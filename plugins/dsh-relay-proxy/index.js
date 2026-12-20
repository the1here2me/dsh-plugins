/**
 * 中转代理（Relay Proxy）— Host usage middleware.
 *
 * The user enters both the official website address and the API address in
 * DSH Settings. Only the API address selects routes, by comparing it with each
 * provider's live configured baseURL. Nothing is embedded in this package:
 * no endpoint, hostname, API key, provider alias, or compaction override.
 */

import z from '@deepseek-ai/schemastery'
import { configuredRelayProviders, endpointKey, normalizeRelayStream, relayContextWindow } from './usage.js'

export const name = 'relay-proxy'
export const inject = ['webServer']

const editable = schema => schema.extra('volatile', true)
const SETTINGS_ROUTE = '/__dsh-relay-proxy-settings'

export const Config = z.object({
  websiteUrl: editable(z.string().default('').description('官网地址：仅保存在本机并用于标识，不参与请求，也不会被插件主动访问。')),
  apiUrl: editable(z.string().default('').description('API 地址：只处理本机 provider 的实际 baseURL 与该地址匹配的中转返回 usage。')),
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
  const current = () => ({
    websiteUrl: typeof fieldValue(config?.websiteUrl) === 'string' ? fieldValue(config.websiteUrl) : saved.websiteUrl,
    apiUrl: typeof fieldValue(config?.apiUrl) === 'string' ? fieldValue(config.apiUrl) : saved.apiUrl,
  })
  const providerCount = url => configuredRelayProviders(ctx.get('settings'), url).size

  ctx.effect(() => ctx.on('llm/stream', (options, next) => {
    const apiUrl = current().apiUrl
    const settings = ctx.get('settings')
    const providers = configuredRelayProviders(settings, apiUrl)
    if (!providers.has(options?.provider)) return next()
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
          sendJson(res, 200, { ok: true, ...values, matchedProviders: providerCount(values.apiUrl) })
          return
        }
        if (method === 'POST' && sub === '/settings') {
          const body = await readJsonBody(req)
          if (typeof body.websiteUrl !== 'string' || typeof body.apiUrl !== 'string') throw new Error('请填写官网地址和 API 地址')
          const values = validateRelayAddresses(body.websiteUrl, body.apiUrl)
          const entry = ctx.fiber?.entry
          const editor = ctx.get?.('configEditor')
          if (entry === undefined || editor === undefined) throw new Error('当前 profile 无法保存插件设置')
          await editor.edit(entry, previous => ({ ...previous, ...values }))
          saved = values
          sendJson(res, 200, { ok: true, ...values, matchedProviders: providerCount(values.apiUrl) })
          return
        }
        sendJson(res, 404, { ok: false, error: '未知接口' })
      } catch (error) {
        sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : '保存设置失败' })
      }
    },
  }))
}
