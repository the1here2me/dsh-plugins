/**
 * Plugin-owned local API relay. Runs only while its DSH Host plugin is loaded;
 * the IPC channel to the parent is the lifetime lease. Credentials are passed
 * through from DSH request headers and are never read, copied, or logged here.
 */
import http from 'node:http'
import https from 'node:https'
import { fileURLToPath } from 'node:url'

export function normalizeAnthropicUsage(usage) {
  if (usage === null || typeof usage !== 'object') return false
  const rawInput = usage.input_tokens
  const cacheRead = usage.cache_read_input_tokens ?? 0
  const cacheWrite = usage.cache_creation_input_tokens ?? 0
  const cached = (Number.isFinite(cacheRead) ? cacheRead : 0) + (Number.isFinite(cacheWrite) ? cacheWrite : 0)
  if (!Number.isFinite(rawInput) || rawInput <= 0 || cached <= 0 || rawInput < cached) return false
  usage.input_tokens = rawInput - cached
  return true
}

/** Fill the standard OpenAI cached-token field when an upstream only returns DeepSeek's native cache counters. Never subtract prompt_tokens: OpenAI already reports uncached + cached there. */
export function normalizeOpenAIUsage(usage) {
  if (usage === null || typeof usage !== 'object' || !Number.isFinite(usage.prompt_tokens)) return false
  const cached = usage.prompt_tokens_details?.cached_tokens
  if (Number.isFinite(cached)) return false
  const nativeHit = usage.prompt_cache_hit_tokens
  if (!Number.isFinite(nativeHit) || nativeHit < 0 || nativeHit > usage.prompt_tokens) return false
  if (usage.prompt_tokens_details === undefined || usage.prompt_tokens_details === null) usage.prompt_tokens_details = {}
  if (typeof usage.prompt_tokens_details !== 'object' || Array.isArray(usage.prompt_tokens_details)) return false
  usage.prompt_tokens_details.cached_tokens = nativeHit
  return true
}

export function normalizeUsageTree(value, protocol = 'anthropic') {
  let changed = false
  if (Array.isArray(value)) {
    for (const item of value) if (normalizeUsageTree(item, protocol)) changed = true
    return changed
  }
  if (value === null || typeof value !== 'object') return false
  for (const [key, child] of Object.entries(value)) {
    if (key === 'usage' && child !== null && typeof child === 'object') {
      if (protocol === 'openai' ? normalizeOpenAIUsage(child) : normalizeAnthropicUsage(child)) changed = true
    } else if (child !== null && typeof child === 'object') {
      if (normalizeUsageTree(child, protocol)) changed = true
    }
  }
  return changed
}

export function transformSseLine(line, protocol = 'anthropic') {
  const eol = line.endsWith('\r') ? '\r' : ''
  const clean = eol ? line.slice(0, -1) : line
  if (!clean.startsWith('data:')) return line
  const payload = clean.slice(5).trimStart()
  if (payload.length === 0 || !payload.includes('"usage"')) return line
  let parsed
  try { parsed = JSON.parse(payload) } catch { return line }
  if (!normalizeUsageTree(parsed, protocol)) return line
  return `data: ${JSON.stringify(parsed)}${eol}`
}

/** Resolve the upstream path for the selected protocol without duplicating an existing version prefix. */
export function upstreamRequestPath(basePath, requestUrl, protocol = 'anthropic') {
  const incoming = new URL(requestUrl?.startsWith('/') ? requestUrl : `/${requestUrl ?? ''}`, 'http:' + '//relay.invalid')
  let pathname = incoming.pathname
  if (protocol === 'openai' && /^\/(?:chat\/completions|completions|responses|models)$/.test(pathname)) pathname = '/v1' + pathname
  if (/\/v1$/.test(basePath) && /^\/v1(?:\/|$)/.test(pathname)) pathname = pathname.slice(3) || '/'
  return basePath + pathname + incoming.search
}

function loopback(req) {
  const address = req.socket?.remoteAddress ?? ''
  return address === '127.0.0.1' || address === '::ffff:127.0.0.1' || address === '::1'
}

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value))
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-store' })
  res.end(body)
}

export function createRelayServer({ upstream, port = 18900, host = '127.0.0.1', protocol = 'anthropic', onListen, onError } = {}) {
  const targetBase = new URL(upstream)
  if (targetBase.protocol !== 'https:' && targetBase.protocol !== 'http:') throw new Error('unsupported upstream protocol')
  if (protocol !== 'anthropic' && protocol !== 'openai') throw new Error('unsupported relay protocol')
  const basePath = targetBase.pathname.replace(/\/$/, '')
  const server = http.createServer((req, res) => {
    if (!loopback(req)) { sendJson(res, 403, { error: 'loopback only' }); return }
    if (req.method === 'GET' && req.url === '/__relay/health') { sendJson(res, 200, { ok: true, service: 'dsh-relay-proxy', protocol }); return }
    if (req.method === 'CONNECT') { sendJson(res, 405, { error: 'CONNECT is not supported' }); return }
    let target
    try { target = new URL(upstreamRequestPath(basePath, req.url, protocol), targetBase.origin) } catch { sendJson(res, 400, { error: 'bad request target' }); return }
    const headers = { ...req.headers }
    for (const name of ['host', 'connection', 'content-length', 'accept-encoding', 'transfer-encoding', 'keep-alive', 'proxy-connection', 'upgrade']) delete headers[name]
    const transport = target.protocol === 'https:' ? https : http
    const upstreamReq = transport.request({ protocol: target.protocol, hostname: target.hostname, port: target.port || undefined, path: target.pathname + target.search, method: req.method, headers })
    let replied = false
    const fail = error => {
      if (replied) { res.destroy(); return }
      replied = true
      sendJson(res, 502, { error: 'upstream unavailable', code: error?.code ?? 'UPSTREAM_ERROR' })
    }
    upstreamReq.on('error', fail)
    upstreamReq.on('response', upstreamRes => {
      replied = true
      const status = upstreamRes.statusCode ?? 502
      const ct = String(upstreamRes.headers['content-type'] ?? '').toLowerCase()
      const responseHeaders = { ...upstreamRes.headers }
      for (const name of ['content-length', 'content-encoding', 'transfer-encoding', 'connection', 'keep-alive']) delete responseHeaders[name]
      if (ct.includes('text/event-stream')) {
        res.writeHead(status, upstreamRes.headers['content-type'] ? { ...responseHeaders, 'content-type': upstreamRes.headers['content-type'] } : responseHeaders)
        if (typeof res.flushHeaders === 'function') res.flushHeaders()
        let pending = ''
        const decoder = new TextDecoder()
        upstreamRes.on('data', chunk => {
          pending += decoder.decode(chunk, { stream: true })
          let index
          while ((index = pending.indexOf('\n')) >= 0) {
            const line = pending.slice(0, index)
            pending = pending.slice(index + 1)
            res.write(transformSseLine(line, protocol) + '\n')
          }
        })
        upstreamRes.on('end', () => {
          pending += decoder.decode()
          if (pending.length > 0) res.write(transformSseLine(pending, protocol))
          res.end()
        })
        upstreamRes.on('error', () => res.destroy())
      } else if (ct.includes('application/json')) {
        const chunks = []
        upstreamRes.on('data', chunk => chunks.push(chunk))
        upstreamRes.on('end', () => {
          const raw = Buffer.concat(chunks)
          let body = raw
          try {
            const parsed = JSON.parse(raw.toString('utf8'))
            if (normalizeUsageTree(parsed, protocol)) body = Buffer.from(JSON.stringify(parsed))
          } catch { /* pass malformed JSON through unchanged */ }
          responseHeaders['content-length'] = body.length
          res.writeHead(status, responseHeaders)
          res.end(body)
        })
        upstreamRes.on('error', () => res.destroy())
      } else {
        res.writeHead(status, responseHeaders)
        upstreamRes.pipe(res)
      }
    })
    req.on('aborted', () => upstreamReq.destroy())
    req.on('error', () => upstreamReq.destroy())
    req.pipe(upstreamReq)
  })
  server.on('error', error => { if (onError) onError(error); else throw error })
  server.on('listening', () => { if (onListen) onListen(server.address()) })
  server.listen(port, host)
  return server
}

async function main() {
  const upstream = process.env.RELAY_UPSTREAM_URL
  const port = Number(process.env.RELAY_PORT ?? 18900)
  const host = process.env.RELAY_HOST ?? '127.0.0.1'
  const protocol = process.env.RELAY_PROTOCOL ?? 'anthropic'
  if (typeof upstream !== 'string' || upstream.length === 0 || !Number.isInteger(port) || port < 1 || port > 65535 || !['127.0.0.1', '::1', 'localhost'].includes(host) || !['anthropic', 'openai'].includes(protocol)) {
    process.send?.({ type: 'error', message: 'invalid service configuration' })
    process.exit(2)
  }
  const report = message => { try { process.send?.(message) } catch { /* parent already gone */ } }
  let closing = false
  let server
  const shutdown = () => {
    if (closing) return
    closing = true
    report({ type: 'stopping' })
    try { server?.closeAllConnections?.() } catch { /* ignore */ }
    if (!server) { process.exit(0); return }
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 1500).unref()
  }
  process.on('disconnect', shutdown)
  process.on('message', message => { if (message?.type === 'shutdown') shutdown() })
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  try {
    server = createRelayServer({ upstream, port, host, protocol, onListen: address => report({ type: 'ready', host, port: address.port }), onError: error => { report({ type: 'error', message: error?.code === 'EADDRINUSE' ? 'port already in use' : 'service listen failed' }); process.exit(3) } })
  } catch {
    report({ type: 'error', message: 'invalid upstream address' })
    process.exit(2)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
