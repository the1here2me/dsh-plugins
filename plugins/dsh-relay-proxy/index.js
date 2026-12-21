/**
 * 中转代理（Relay Proxy）— Host middleware + plugin-owned local service.
 * Service files live beside this Host entry. The child process is tied to this
 * plugin's lifetime through IPC; nothing is registered in Windows or copied
 * outside the plugin directory. No real endpoint or credential is embedded.
 */

import z from '@deepseek-ai/schemastery'
import { spawn } from 'node:child_process'
/* @dxy 2026-12-21: 子进程工作目录改用系统临时目录，避免占用插件安装目录 */
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { configuredRelayProviders, endpointKey, normalizeRelayStream, relayContextWindow } from './usage.js'

export const name = 'relay-proxy'
export const inject = ['webServer']

const editable = schema => schema.extra('volatile', true)
const SETTINGS_ROUTE = '/__dsh-relay-proxy-settings'
const DEFAULT_SERVICE_PORT = 18900
const SERVICE_HOST = '127.0.0.1'
const DAEMON_PATH = fileURLToPath(new URL('./relay-daemon.mjs', import.meta.url))
const serviceUrl = port => 'http:' + '//' + SERVICE_HOST + ':' + port

export const Config = z.object({
  websiteUrl: editable(z.string().default('').description('官网地址：仅保存在本机并用于标识，不参与请求，也不会被插件主动访问。')),
  apiUrl: editable(z.string().default('').description('API 地址：本地中转服务转发到此上游；直连时也用于匹配该路由的返回 usage。')),
  serviceEnabled: editable(z.boolean().default(true).description('随 DSH 自动启动本地中转服务；仅监听本机回环端口，插件停用或 DSH 退出时自动停止。')),
  servicePort: editable(z.number().min(1024).max(65535).default(DEFAULT_SERVICE_PORT).description('本地中转服务端口（1024–65535）。端口被占用时修改并保存会自动用新端口重启服务。')),
  protocol: editable(z.string().default('anthropic').description('转发适配协议：anthropic（Messages）或 openai（Chat Completions）。需与 DSH 模型 provider 的 api 保持对应。')),
})

/** Read either a live volatile Config field or a plain value. */
function fieldValue(field) {
  return typeof field?.get === 'function' ? field.get() : field
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req, limit = 16 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new Error('请求内容过大')
    chunks.push(chunk)
  }
  let parsed
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  } catch {
    throw new Error('请求格式无效')
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('请求格式无效')
  return parsed
}

/** Validate the two user-entered addresses. Both empty disables; one alone is rejected. */
export function validateRelayAddresses(websiteUrl, apiUrl) {
  const website = websiteUrl.trim()
  const api = apiUrl.trim()
  if (website.length === 0 && api.length === 0) return { websiteUrl: '', apiUrl: '' }
  if (website.length === 0 || api.length === 0) throw new Error('请同时填写官网地址和 API 地址，或全部留空停用')
  if (endpointKey(website) === null || endpointKey(api) === null) {
    throw new Error('请输入完整有效的官网地址和 API 地址（包含协议，不含账号密码）')
  }
  return { websiteUrl: website, apiUrl: api }
}

export function apply(ctx, config) {
  let saved = {
    websiteUrl: typeof fieldValue(config?.websiteUrl) === 'string' ? fieldValue(config.websiteUrl) : '',
    apiUrl: typeof fieldValue(config?.apiUrl) === 'string' ? fieldValue(config.apiUrl) : '',
  }
  let savedEnabled = typeof fieldValue(config?.serviceEnabled) === 'boolean' ? fieldValue(config.serviceEnabled) : true
  const validPort = value => Number.isInteger(value) && value >= 1024 && value <= 65535
  let savedPort = validPort(fieldValue(config?.servicePort)) ? fieldValue(config.servicePort) : DEFAULT_SERVICE_PORT
  const validProtocol = value => value === 'anthropic' || value === 'openai'
  let savedProtocol = validProtocol(fieldValue(config?.protocol)) ? fieldValue(config.protocol) : 'anthropic'
  const current = () => ({
    websiteUrl: typeof fieldValue(config?.websiteUrl) === 'string' ? fieldValue(config.websiteUrl) : saved.websiteUrl,
    apiUrl: typeof fieldValue(config?.apiUrl) === 'string' ? fieldValue(config.apiUrl) : saved.apiUrl,
    servicePort: validPort(fieldValue(config?.servicePort)) ? fieldValue(config.servicePort) : savedPort,
    protocol: validProtocol(fieldValue(config?.protocol)) ? fieldValue(config.protocol) : savedProtocol,
  })
  const enabled = () => typeof fieldValue(config?.serviceEnabled) === 'boolean' ? fieldValue(config.serviceEnabled) : savedEnabled
  const providerCount = url => configuredRelayProviders(ctx.get('settings'), url).size
  const localProviderCount = () => providerCount(serviceUrl(activePort ?? current().servicePort))

  let child = null
  let ready = false
  let activePort = null
  let wanted = false
  let disposed = false
  let serviceError = null
  let starting = null
  let restartTimer = null

  const serviceState = () => ({
    enabled: enabled(),
    wanted,
    running: child !== null && ready && child.connected,
    pid: child !== null && ready ? child.pid : null,
    host: '127.0.0.1',
    port: activePort ?? current().servicePort,
    url: serviceUrl(activePort ?? current().servicePort),
    error: serviceError,
    lifetime: 'plugin-ipc',
    protocol: current().protocol,
  })

  const scheduleRestart = () => {
    if (disposed || !wanted || restartTimer !== null) return
    restartTimer = setTimeout(() => { restartTimer = null; if (!disposed && wanted) void startService() }, 900)
    restartTimer.unref?.()
  }

  async function stopService() {
    wanted = false
    if (restartTimer !== null) { clearTimeout(restartTimer); restartTimer = null }
    const proc = child
    ready = false
    activePort = null
    if (proc === null) return
    await new Promise(resolve => {
      let finished = false
      const done = () => { if (!finished) { finished = true; resolve() } }
      proc.once('exit', done)
      try { proc.send({ type: 'shutdown' }) } catch { /* already disconnected */ }
      try { proc.disconnect() } catch { /* already disconnected */ }
      const fallback = setTimeout(() => { try { proc.kill() } catch { /* gone */ } done() }, 1800)
      fallback.unref?.()
    })
    if (child === proc) { child = null; ready = false }
  }

  function startService() {
    if (disposed) return Promise.resolve(serviceState())
    wanted = true
    if (child !== null && ready && child.connected) return Promise.resolve(serviceState())
    if (starting !== null) return starting
    const apiUrl = current().apiUrl
    if (endpointKey(apiUrl) === null) { serviceError = '请先保存有效的 API 地址'; wanted = false; return Promise.resolve(serviceState()) }
    const servicePort = current().servicePort
    if (!validPort(servicePort)) { serviceError = '本地服务端口无效'; wanted = false; return Promise.resolve(serviceState()) }
    serviceError = null
    starting = new Promise(resolve => {
      let settled = false
      const finish = () => { if (!settled) { settled = true; resolve(serviceState()) } }
      let proc
      try {
        proc = spawn(process.execPath, [DAEMON_PATH], {
          /* 2026-12-21 @dxy修改: 原目录作为 cwd 会被 Windows 占用，pnpm 无法改名替换；改用系统临时目录 */
          // cwd: fileURLToPath(new URL('.', import.meta.url)),
          cwd: tmpdir(), // @dxy
          env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', RELAY_HOST: SERVICE_HOST, RELAY_PORT: String(servicePort), RELAY_UPSTREAM_URL: apiUrl, RELAY_PROTOCOL: current().protocol },
          stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true, detached: false,
        })
      } catch { serviceError = '无法启动本地服务'; wanted = false; starting = null; finish(); return }
      child = proc
      ready = false
      const startupTimer = setTimeout(() => { if (!ready) { serviceError = '本地服务启动超时'; wanted = false; try { proc.kill() } catch { /* gone */ } finish() } }, 5000)
      startupTimer.unref?.()
      proc.on('message', message => {
        if (message?.type === 'ready') { ready = true; activePort = Number(message.port); clearTimeout(startupTimer); finish() }
        else if (message?.type === 'error') { serviceError = message.message || '本地服务启动失败'; wanted = false; clearTimeout(startupTimer); finish() }
      })
      proc.on('error', () => { serviceError = '本地服务进程错误'; wanted = false; clearTimeout(startupTimer); finish() })
      proc.on('exit', () => {
        clearTimeout(startupTimer)
        if (child === proc) { child = null; ready = false }
        finish()
        if (!disposed && wanted) scheduleRestart()
      })
    }).finally(() => { starting = null })
    return starting
  }

  async function persist(patch) {
    const entry = ctx.fiber?.entry
    const editor = ctx.get?.('configEditor')
    if (entry === undefined || editor === undefined) throw new Error('当前 profile 无法保存插件设置')
    await editor.edit(entry, previous => ({ ...previous, ...patch }))
  }

  ctx.effect(() => () => { disposed = true; void stopService() })
  ctx.effect(() => ctx.on('llm/stream', (options, next) => {
    const apiUrl = current().apiUrl
    const settings = ctx.get('settings')
    const providers = configuredRelayProviders(settings, apiUrl)
    if (current().protocol !== 'anthropic' || !providers.has(options?.provider)) return next()
    return normalizeRelayStream(next(), {
      model: options.model,
      contextWindow: relayContextWindow(settings, apiUrl, options.provider, options.model),
    })
  }))

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: SETTINGS_ROUTE,
    handler: async (req, res) => {
      try {
        const url = new URL(req.url ?? '/', 'http:' + '//host.invalid')
        const sub = url.pathname.slice(SETTINGS_ROUTE.length).replace(/\/+$/, '')
        const method = (req.method ?? 'GET').toUpperCase()
        if (method === 'GET' && (sub === '' || sub === '/state')) {
          const values = current()
          sendJson(res, 200, { ok: true, ...values, matchedProviders: providerCount(values.apiUrl), localProviders: localProviderCount(), service: serviceState() })
          return
        }
        if (method === 'POST' && sub === '/settings') {
          const body = await readJsonBody(req)
          if (typeof body.websiteUrl !== 'string' || typeof body.apiUrl !== 'string') throw new Error('请填写官网地址和 API 地址')
          const port = body.servicePort === undefined ? current().servicePort : Number(body.servicePort)
          if (!validPort(port)) throw new Error('本地服务端口必须是 1024–65535 的整数')
          if (port !== current().servicePort && (ready || starting !== null)) throw new Error('本地服务正在运行，请先停止服务再修改端口')
          const protocol = body.protocol === undefined ? current().protocol : body.protocol
          if (!validProtocol(protocol)) throw new Error('转发协议必须是 anthropic 或 openai')
          const values = { ...validateRelayAddresses(body.websiteUrl, body.apiUrl), servicePort: port, protocol }
          const wasWanted = wanted
          await persist(values)
          saved = values
          savedPort = port
          savedProtocol = protocol
          if (wasWanted) {
            await stopService()
            if (endpointKey(values.apiUrl) !== null) await startService()
          }
          sendJson(res, 200, { ok: true, ...values, matchedProviders: providerCount(values.apiUrl), localProviders: localProviderCount(), service: serviceState() })
          return
        }
        if (method === 'POST' && sub === '/service/start') {
          await persist({ serviceEnabled: true })
          savedEnabled = true
          const state = await startService()
          sendJson(res, 200, { ok: state.running, service: state, error: state.error ?? undefined })
          return
        }
        if (method === 'POST' && sub === '/service/stop') {
          await stopService()
          sendJson(res, 200, { ok: true, service: serviceState() })
          return
        }
        if (method === 'POST' && sub === '/service/delete') {
          await stopService()
          await persist({ serviceEnabled: false })
          savedEnabled = false
          sendJson(res, 200, { ok: true, service: serviceState() })
          return
        }
        sendJson(res, 404, { ok: false, error: '未知接口' })
      } catch (error) {
        sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : '保存设置失败' })
      }
    },
  }))

  if (enabled()) void startService()
}
