import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  configuredRelayProviders,
  endpointKey,
  normalizeRelayStream,
  normalizeRelayUsage,
  relayContextWindow,
} from '../usage.js'
import { createRelayServer, normalizeAnthropicUsage, normalizeOpenAIUsage, normalizeUsageTree, transformSseLine, upstreamRequestPath } from '../relay-daemon.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')
const pkg = JSON.parse(read('package.json'))
const patch = read('cordis.patch.yml')
const host = read('index.js')
const client = read('client.js')
const usage = read('usage.js')

// Public package identity and files: generic name, no shipped endpoint literals.
assert.equal(pkg.name, 'dsh-relay-proxy')
assert.equal(pkg.version, '2.2.2')
assert.equal(pkg.engines?.dsh, '^0.4.0-rc.1')
assert.equal(pkg.license, 'MIT')
assert.equal(pkg.repository.directory, 'plugins/dsh-relay-proxy')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(pkg.dsh.client.platform, 'web')
assert.equal(pkg.exports['.'], './index.js')
assert.equal(pkg.exports['./client'], './client.js')
assert.equal(pkg.peerDependencies['@deepseek-ai/schemastery'], '^3.18.1')
for (const file of [...pkg.files, 'test/offline.test.mjs']) {
  const pattern = pkg.files.includes(file) && file.includes('*') ? null : file
  if (pattern !== null) assert.ok(fs.existsSync(path.join(root, pattern)), `missing file ${file}`)
}
for (const locale of ['zh', 'en']) {
  const meta = JSON.parse(read(`locale/${locale}.json`)).meta
  assert.ok(typeof meta.title === 'string' && meta.title.length > 0)
  assert.ok(typeof meta.description === 'string' && meta.description.length > 0)
}
assert.equal(JSON.parse(read('locale/zh.json')).meta.title, '中转代理')

// No public plugin text may contain a protocol address, real endpoint, or credential.
const OLD_BRAND = ['tok', 'en0'].join('')
for (const file of pkg.files) {
  if (file.includes('*')) continue
  const text = read(file)
  assert.doesNotMatch(text, /https?:\/\//i, `${file} contains a literal protocol address`)
  assert.ok(!text.toLowerCase().includes(OLD_BRAND), `${file} retains the old service-specific name`)
}
const testText = read('test/offline.test.mjs')
assert.doesNotMatch(testText, /https?:\/\//i, 'test source contains a literal protocol address')
assert.ok(!testText.toLowerCase().includes(OLD_BRAND), 'test source retains the old service-specific name')
assert.match(pkg.repository.url, /^git\+ssh:/)

// Two independently user-entered settings; no hard-coded routes or thresholds.
assert.match(host, /import z from '@deepseek-ai\/schemastery'/)
assert.match(host, /export const Config = z\.object\(\{\s*websiteUrl: editable\(z\.string\(\)\.default\(''\)\.description/)
assert.match(host, /apiUrl: editable\(z\.string\(\)\.default\(''\)\.description/)
assert.match(host, /const editable = schema => schema\.extra\('volatile', true\)/)
assert.match(host, /configuredRelayProviders\(settings, apiUrl\)/)
assert.match(host, /relayContextWindow\(settings, apiUrl, options\.provider, options\.model\)/)
assert.match(host, /relay-daemon\.mjs/)
assert.match(host, /import \{ tmpdir \} from 'node:os'/)
assert.match(host, /cwd: tmpdir\(\)/)
assert.doesNotMatch(host, /^\s*cwd: fileURLToPath\(new URL\('\.', import\.meta\.url\)\),?\s*$/m, 'relay daemon must not use its plugin directory as cwd')
assert.match(host, /RELAY_UPSTREAM_URL: apiUrl/)
assert.match(host, /RELAY_PROTOCOL: current\(\)\.protocol/)
assert.match(host, /protocol: editable\(z\.string\(\)\.default\('anthropic'\)/)
assert.match(host, /proc\.disconnect\(\)/)
assert.match(host, /\/service\/start/)
assert.match(host, /\/service\/stop/)
assert.match(host, /\/service\/delete/)
assert.match(host, /本地服务正在运行，请先停止服务再修改端口/)
assert.match(client, /disabled: busy \|\| service\?\.running === true/)
assert.doesNotMatch(host, /https?:\/\/|sha256|deepseek-flash|compaction-basic|fetch\(/i)
assert.ok(!host.toLowerCase().includes(OLD_BRAND))
assert.match(patch, /- insert:\n\s+- id: relay-proxy\n\s+name: 'dsh-relay-proxy'\n\s+config: \{\}/)
assert.doesNotMatch(patch, /compaction-basic|modelPolicies|thresholdRatio|provider:/)

// Client uses only the React module-table entry, alias colors, two inputs and localized UI.
assert.match(client, /window\.__ModuleLoader__\.load\(\{\s*id: 'dsh-relay-proxy'/)
assert.match(client, /const React = require\('react'\)/)
assert.match(client, /ctx\.slots\.inject\('settings\.section'/)
assert.match(client, /ctx\.locale\.register\(NS, dictionaries\)/)
assert.match(client, /nav: '中转代理'/)
assert.match(client, /websiteLabel: '官网地址'/)
assert.match(client, /apiLabel: 'API 地址'/)
assert.match(client, /JSON\.stringify\(\{ websiteUrl: website\.trim\(\), apiUrl: api\.trim\(\), servicePort: Number\(port\.trim\(\)\), protocol \}\)/)
assert.match(client, /h\('select', \{ id: 'rp-adapter', name: 'protocol'/)
assert.match(client, /value: 'anthropic'[\s\S]*value: 'openai'/)
assert.match(client, /role: 'alert'/)
assert.match(client, /role: 'status'/)
assert.doesNotMatch(client, /^\s*import\s/m)
assert.doesNotMatch(client, /require\('@deepseek-ai|require\("@deepseek-ai/)
assert.doesNotMatch(client, /https?:\/\/|sha256/i)
assert.doesNotMatch(client, /#(?:[0-9a-fA-F]{3,8})\b|rgb\(|rgba\(|hsl\(/)
assert.match(usage, /url\.username\.length > 0 \|\| url\.password\.length > 0/)

// User-entered address matching: scheme + exact normalized hostname + effective port.
const HTTPS = 'https:' + '//'
const HTTP = 'http:' + '//'
const apiAddress = HTTPS + 'api.example.test'
assert.equal(endpointKey(apiAddress), HTTPS + 'api.example.test:443')
assert.equal(endpointKey(HTTPS + 'api.example.test/v1/chat'), HTTPS + 'api.example.test:443')
assert.equal(endpointKey(HTTPS + 'api.example.test:8443'), HTTPS + 'api.example.test:8443')
assert.equal(endpointKey(HTTP + 'api.example.test'), HTTP + 'api.example.test:80')
assert.equal(endpointKey(''), null)
assert.equal(endpointKey('not a URL'), null)
assert.equal(endpointKey('ftp:' + '//api.example.test'), null)
assert.equal(endpointKey([HTTPS, 'user', ':', 'dummy', '@api.example.test'].join('')), null, 'embedded credentials are rejected')
assert.notEqual(endpointKey(HTTPS + 'www.example.test'), endpointKey(apiAddress), 'official www host is not silently aliased to API host')
assert.notEqual(endpointKey(HTTPS + 'api.example.test:8443'), endpointKey(apiAddress), 'effective port must match')
assert.notEqual(endpointKey(HTTP + 'api.example.test'), endpointKey(apiAddress), 'scheme must match')

const websiteAddress = HTTPS + 'www.example.test'
const settings = {
  describe: () => [
    { ns: 'other', value: { unrelated: true } },
    {
      ns: 'llm-pi-ai',
      value: {
        providers: {
          'configured-on-api': {
            baseURL: HTTPS + 'api.example.test/v1', apiKeyEnv: 'FAKE_TEST_ONLY',
            models: [{ id: 'relay-model', contextWindow: 900_000 }],
          },
          'another-alias-on-api': { baseURL: HTTPS + 'api.example.test/relay' },
          'configured-on-local-relay': { baseURL: 'http:' + '//127.0.0.1:18900' },
          'configured-on-official-www': { baseURL: HTTPS + 'www.example.test' },
          'same-host-other-port': { baseURL: HTTPS + 'api.example.test:8443/v1' },
          'same-host-other-scheme': { baseURL: HTTP + 'api.example.test/v1' },
          malformed: { baseURL: 'not a URL' },
        },
      },
    },
  ],
}
const recognized = configuredRelayProviders(settings, apiAddress)
assert.deepEqual([...recognized], ['configured-on-api', 'another-alias-on-api'])
assert.ok(!recognized.has('configured-on-official-www'), 'official address never selects a provider')
assert.ok(!recognized.has('same-host-other-port'))
assert.ok(!recognized.has('same-host-other-scheme'))
assert.equal(configuredRelayProviders(settings, websiteAddress).has('configured-on-official-www'), true, 'matching is literal to whatever the user put in API address')
assert.deepEqual([...configuredRelayProviders(settings, 'http:' + '//127.0.0.1:18900')], ['configured-on-local-relay'], 'local service mode selects providers pointing at the loopback relay')
assert.equal(configuredRelayProviders(settings, '').size, 0, 'empty API address disables middleware')
assert.equal(configuredRelayProviders(settings, '   ').size, 0)
assert.equal(configuredRelayProviders(settings, 'not a URL').size, 0)
assert.equal(configuredRelayProviders(undefined, apiAddress).size, 0)
assert.equal(configuredRelayProviders(null, apiAddress).size, 0)
assert.equal(configuredRelayProviders({}, apiAddress).size, 0)
assert.equal(configuredRelayProviders({ describe: () => { throw new Error('unavailable') } }, apiAddress).size, 0)
assert.equal(configuredRelayProviders({ describe: () => null }, apiAddress).size, 0)
assert.equal(relayContextWindow(settings, apiAddress, 'configured-on-api', 'relay-model'), 900_000)
assert.equal(relayContextWindow(settings, apiAddress, 'configured-on-api', 'unknown-model'), undefined)
assert.equal(relayContextWindow(settings, apiAddress, 'configured-on-official-www', 'relay-model'), undefined)
assert.equal(relayContextWindow(settings, '', 'configured-on-api', 'relay-model'), undefined)
assert.equal(relayContextWindow(undefined, apiAddress, 'configured-on-api', 'relay-model'), undefined)

// Usage normalization and derived cache-hit statistics.
const cold = { inputTokens: 406_000, outputTokens: 700, totalTokens: 406_700 }
assert.equal(normalizeRelayUsage(cold), cold, 'zero-cache usage passes through unchanged')

const warm = { inputTokens: 406_733, outputTokens: 303, cacheReadTokens: 405_674, totalTokens: 812_710 }
const fixedWarm = normalizeRelayUsage(warm)
assert.deepEqual(fixedWarm, { inputTokens: 1_059, outputTokens: 303, cacheReadTokens: 405_674, totalTokens: 407_036 })
assert.equal(fixedWarm.inputTokens + fixedWarm.cacheReadTokens + fixedWarm.outputTokens, fixedWarm.totalTokens, 'DSH disjoint buckets sum to corrected total')
assert.equal(warm.inputTokens, 406_733, 'input usage object is not mutated')

const partialWarm = { inputTokens: 405_775, outputTokens: 807, cacheReadTokens: 21_250, totalTokens: 427_832 }
const fixedPartial = normalizeRelayUsage(partialWarm)
assert.deepEqual(fixedPartial, { inputTokens: 384_525, outputTokens: 807, cacheReadTokens: 21_250, totalTokens: 406_582 })
function promptTokens(value) {
  return value.inputTokens + (value.cacheReadTokens ?? 0) + (value.cacheWriteTokens ?? 0)
}
function cacheHitPercent(value) {
  return (value.cacheReadTokens ?? 0) / promptTokens(value) * 100
}
assert.equal(fixedWarm.totalTokens - fixedWarm.outputTokens, promptTokens(fixedWarm))
assert.equal(fixedPartial.totalTokens - fixedPartial.outputTokens, promptTokens(fixedPartial))
assert.ok(cacheHitPercent(warm) < 50)
assert.ok(cacheHitPercent(fixedWarm) > 99.7)
assert.ok(cacheHitPercent(fixedPartial) > 5.2 && cacheHitPercent(fixedPartial) < 5.3)

const mixed = { inputTokens: 500_000, outputTokens: 100, cacheReadTokens: 400_000, cacheWriteTokens: 50_000, totalTokens: 950_100 }
const fixedMixed = normalizeRelayUsage(mixed)
assert.deepEqual(fixedMixed, { inputTokens: 50_000, outputTokens: 100, cacheReadTokens: 400_000, cacheWriteTokens: 50_000, totalTokens: 500_100 })
assert.equal(cacheHitPercent(fixedMixed), 80, 'cache-read hit rate excludes uncached and cache-write input')
assert.equal(mixed.inputTokens, 500_000)

const alreadyDisjoint = { inputTokens: 1_000, outputTokens: 100, cacheReadTokens: 20_000, totalTokens: 21_100 }
assert.equal(normalizeRelayUsage(alreadyDisjoint), alreadyDisjoint, 'disjoint provider usage is not subtracted twice')
assert.equal(normalizeRelayUsage(null), null)

// Streaming middleware preserves order/content and rewrites only usage chunks.
const original = [
  { type: 'reasoning-delta', index: 0, text: 'thinking' },
  { type: 'text-delta', index: 1, text: 'answer' },
  { type: 'usage', usage: warm },
  { type: 'finish', reason: { kind: 'stop' } },
]
async function* source() { for (const chunk of original) yield chunk }
const received = []
for await (const chunk of normalizeRelayStream(source())) received.push(chunk)
assert.equal(received.length, original.length)
assert.equal(received[0], original[0])
assert.equal(received[1], original[1])
assert.deepEqual(received[2].usage, fixedWarm)
assert.equal(received[3], original[3])
assert.equal(original[2].usage, warm, 'chunk usage is not mutated')

// pi-ai's silent-overflow check runs before middleware and sees raw inclusive input + cacheRead.
async function collect(iterable) { const chunks = []; for await (const chunk of iterable) chunks.push(chunk); return chunks }
const rawHigh = { inputTokens: 717_385, outputTokens: 1_868, cacheReadTokens: 716_970, totalTokens: 1_436_223 }
assert.equal(normalizeRelayUsage(rawHigh).inputTokens + normalizeRelayUsage(rawHigh).cacheReadTokens, 717_385, 'normalized prompt fits configured window')
assert.ok(rawHigh.inputTokens + rawHigh.cacheReadTokens > 900_000, 'raw inclusive prompt crosses window in pi-ai check')
const syntheticName = 'relay-model'
async function* falseOverflowSource() {
  yield { type: 'block-end', index: 0, block: { type: 'reasoning', text: 'actual reasoning' } }
  yield { type: 'block-end', index: 1, block: { type: 'text', text: 'actual final answer' } }
  yield { type: 'usage', usage: rawHigh }
  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'CONTEXT_WINDOW_EXCEEDED', message: `pi-ai detected context overflow for model "${syntheticName}"` } } }
}
const repaired = await collect(normalizeRelayStream(falseOverflowSource(), { model: syntheticName, contextWindow: 900_000 }))
assert.equal(repaired.at(-1).reason.kind, 'stop', 'false synthetic overflow after normal final output is restored to stop')
assert.equal(repaired[0].block.text, 'actual reasoning')
assert.equal(repaired[1].block.text, 'actual final answer')
assert.equal(repaired[2].usage.inputTokens, 415)
assert.equal(repaired[2].usage.totalTokens, 719_253)

async function* realOverflowSource() {
  const raw = { inputTokens: 950_000, outputTokens: 100, cacheReadTokens: 10_000, totalTokens: 960_100 }
  yield { type: 'usage', usage: raw }
  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'CONTEXT_WINDOW_EXCEEDED', message: `pi-ai detected context overflow for model "${syntheticName}"` } } }
}
assert.equal((await collect(normalizeRelayStream(realOverflowSource(), { model: syntheticName, contextWindow: 900_000 }))).at(-1).reason.kind, 'error', 'real overflow remains an error')
assert.equal((await collect(normalizeRelayStream(falseOverflowSource(), { model: syntheticName }))).at(-1).reason.kind, 'error', 'missing contextWindow fails closed')
assert.equal((await collect(normalizeRelayStream(falseOverflowSource(), { model: 'another-model', contextWindow: 900_000 }))).at(-1).reason.kind, 'error', 'provider error with another model message is not rewritten')

async function* realProviderErrorSource() {
  yield { type: 'usage', usage: rawHigh }
  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'CONTEXT_WINDOW_EXCEEDED', message: 'provider says prompt is too long' } } }
}
assert.equal((await collect(normalizeRelayStream(realProviderErrorSource(), { model: syntheticName, contextWindow: 900_000 }))).at(-1).reason.kind, 'error', 'provider-reported overflow is not rewritten')

// Local HTTP relay transforms Anthropic usage on the wire, before pi-ai classifies it.
const anthropic = { input_tokens: 717_385, cache_read_input_tokens: 716_970, cache_creation_input_tokens: 0, output_tokens: 1_868 }
const anthropicCopy = structuredClone(anthropic)
assert.equal(normalizeAnthropicUsage(anthropic), true)
assert.equal(anthropic.input_tokens, 415)
assert.equal(anthropic.cache_read_input_tokens, 716_970)
assert.equal(anthropic.output_tokens, 1_868)
assert.equal(normalizeAnthropicUsage(anthropicCopy), true)
assert.equal(normalizeAnthropicUsage({ input_tokens: 415, cache_read_input_tokens: 716_970 }), false, 'already disjoint usage is not subtracted twice')
const event = { type: 'message_start', message: { usage: { input_tokens: 717_385, cache_read_input_tokens: 716_970, cache_creation_input_tokens: 0, output_tokens: 1 } } }
const wire = transformSseLine('data: ' + JSON.stringify(event))
const parsedWire = JSON.parse(wire.slice(6))
assert.equal(parsedWire.message.usage.input_tokens, 415)
assert.equal(parsedWire.message.usage.cache_read_input_tokens, 716_970)
assert.equal(transformSseLine('event: message_start'), 'event: message_start')

// OpenAI usage stays inclusive in prompt_tokens. DSH/pi-ai splits cached_tokens itself.
const openaiUsage = { prompt_tokens: 1475, completion_tokens: 12, total_tokens: 1487, prompt_tokens_details: { cached_tokens: 1408 } }
assert.equal(normalizeOpenAIUsage(openaiUsage), false)
assert.deepEqual(openaiUsage, { prompt_tokens: 1475, completion_tokens: 12, total_tokens: 1487, prompt_tokens_details: { cached_tokens: 1408 } }, 'OpenAI prompt_tokens is not subtracted')
const nativeOpenAI = { prompt_tokens: 1475, completion_tokens: 12, total_tokens: 1487, prompt_cache_hit_tokens: 1408 }
assert.equal(normalizeOpenAIUsage(nativeOpenAI), true)
assert.deepEqual(nativeOpenAI.prompt_tokens_details, { cached_tokens: 1408 })
assert.equal(nativeOpenAI.prompt_tokens, 1475)
const openaiChunk = { choices: [], usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120, prompt_cache_hit_tokens: 80 } }
const openaiWire = JSON.parse(transformSseLine('data: ' + JSON.stringify(openaiChunk), 'openai').slice(6))
assert.equal(openaiWire.usage.prompt_tokens_details.cached_tokens, 80)
assert.equal(openaiWire.usage.prompt_tokens, 100)
assert.equal(transformSseLine('data: ' + JSON.stringify(event), 'openai'), 'data: ' + JSON.stringify(event), 'Anthropic usage is untouched in OpenAI mode')
assert.equal(upstreamRequestPath('', '/chat/completions', 'openai'), '/v1/chat/completions')
assert.equal(upstreamRequestPath('', '/v1/chat/completions?trace=1', 'openai'), '/v1/chat/completions?trace=1')
assert.equal(upstreamRequestPath('/v1', '/v1/chat/completions', 'openai'), '/v1/chat/completions')
assert.equal(upstreamRequestPath('', '/v1/messages?beta=true', 'anthropic'), '/v1/messages?beta=true')
assert.throws(() => createRelayServer({ upstream: HTTPS + 'api.example.test', protocol: 'invalid' }))
assert.equal(transformSseLine('data: {"type":"content_block_delta","delta":{"text":"unchanged"}}'), 'data: {"type":"content_block_delta","delta":{"text":"unchanged"}}')
assert.equal(normalizeUsageTree({ message: { usage: { input_tokens: 1_000, cache_read_input_tokens: 900, output_tokens: 2 } } }), true)

console.log('Relay Proxy offline tests passed')
