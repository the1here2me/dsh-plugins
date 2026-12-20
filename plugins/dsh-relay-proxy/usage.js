/**
 * Pure usage normalization and relay-route matching for the Host middleware.
 * No network access, credentials, hard-coded hostnames, or built-in addresses.
 */

/** Normalize a user-entered address to scheme + lower-case host + effective port. */
export function endpointKey(value) {
  if (typeof value !== 'string' || value.trim().length === 0) return null
  let url
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username.length > 0 || url.password.length > 0) return null
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  const port = url.port || (url.protocol === 'https:' ? '443' : '80')
  return `${url.protocol}//${host}:${port}`
}

/**
 * Resolve provider ids whose live configured baseURL matches the API address
 * entered by the user. No alias or alternate-domain matching is performed.
 * Fails closed on missing settings, empty/invalid input, or malformed entries.
 */
export function configuredRelayProviders(settings, apiUrl) {
  const result = new Set()
  const wanted = endpointKey(apiUrl)
  if (wanted === null || settings === undefined || settings === null || typeof settings.describe !== 'function') return result
  let descriptors
  try {
    descriptors = settings.describe()
  } catch {
    return result
  }
  if (!Array.isArray(descriptors)) return result
  for (const descriptor of descriptors) {
    const providers = descriptor?.value?.providers
    if (providers === null || typeof providers !== 'object') continue
    for (const [providerId, profile] of Object.entries(providers)) {
      if (endpointKey(profile?.baseURL) === wanted) result.add(providerId)
    }
  }
  return result
}

/**
 * Convert an inclusive prompt count into DSH's disjoint token buckets.
 * Zero-cache and already-disjoint usage pass through unchanged; input is not mutated.
 */
export function normalizeRelayUsage(usage) {
  if (usage === null || typeof usage !== 'object') return usage
  const rawInput = usage.inputTokens
  const cacheRead = usage.cacheReadTokens ?? 0
  const cacheWrite = usage.cacheWriteTokens ?? 0
  const cached = cacheRead + cacheWrite
  if (!Number.isFinite(rawInput) || !Number.isFinite(cached) || rawInput <= 0 || cached <= 0) return usage
  // Disjoint providers can have cached input greater than uncached input.
  // The configured relay reports an inclusive prompt count covering these buckets.
  if (rawInput < cached) return usage
  const inputTokens = rawInput - cached
  const totalTokens = typeof usage.totalTokens === 'number' && Number.isFinite(usage.totalTokens)
    ? Math.max(0, usage.totalTokens - cached)
    : inputTokens + cacheRead + cacheWrite + (usage.outputTokens ?? 0)
  return { ...usage, inputTokens, totalTokens }
}

/** Async stream wrapper preserving every non-usage chunk and backpressure. */
export async function* normalizeRelayStream(source) {
  for await (const chunk of source) {
    if (chunk !== null && typeof chunk === 'object' && chunk.type === 'usage' && chunk.usage !== null && chunk.usage !== undefined) {
      const usage = normalizeRelayUsage(chunk.usage)
      yield usage === chunk.usage ? chunk : { ...chunk, usage }
    } else {
      yield chunk
    }
  }
}
