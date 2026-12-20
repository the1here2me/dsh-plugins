/** Rule configuration Host half: native AGENTS.md, the rule library, and MD assignments for real DSH hooks. */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

export const name = 'global-rules-hooks'
export const inject = ['webServer']

/** Exact path prefix of this plugin's authenticated browser API. */
export const ROUTE_PREFIX = '/__dsh-global-rules'
/** Fallback rule-library folder under the resolved harness home. */
export const DEFAULT_RULES_SUBDIR = 'rules'
/** Source kind recorded on injected durable user messages. */
export const SOURCE_KIND = 'global-rules-hooks'
/** Upper bound for one JSON request body (rules are small text files). */
export const MAX_BODY_BYTES = 2 * 1024 * 1024
/** Old versions parked AGENTS.md here. Kept only so the new hard-delete mode can remove it. */
const LEGACY_AGENTS_BACKUP_FILE = 'AGENTS.disabled.md'
const GLOBAL_RULES_FILE = '全局规则.md'

/** DSH hooks whose contracts can carry rule text. Names are the live Cordis event names. */
export const SUPPORTED_HOOKS = Object.freeze([
  { id: 'system-prompt/assemble', kind: 'context' },
  { id: 'agent/pre-step', kind: 'user-step' },
  { id: 'tools/post-execute', kind: 'tool-context' },
])
export const HOOK_IDS = Object.freeze(SUPPORTED_HOOKS.map(hook => hook.id))
const LEGACY_HOOK_ID = 'agent/pre-step'

/** Resolve the same harness home `dsh-home-paths` uses for this process. */
export function resolveHome(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  return path.resolve(configured.length > 0 ? configured : path.join(os.homedir(), '.dsh'))
}

/** Coerce a raw loader config into the three fields this plugin understands. */
export function normalizeConfig(raw) {
  const value = raw !== null && typeof raw === 'object' ? raw : {}
  const rulesRoot = typeof value.rulesRoot === 'string' && value.rulesRoot.trim().length > 0
    ? path.resolve(value.rulesRoot.trim())
    : path.join(resolveHome(), DEFAULT_RULES_SUBDIR)
  const explicitHooks = value.hooks !== null && typeof value.hooks === 'object' && !Array.isArray(value.hooks)
  const hooks = {}
  for (const id of HOOK_IDS) {
    const selected = explicitHooks && typeof value.hooks[id] === 'string' ? value.hooks[id].trim().replace(/\\/g, '/') : ''
    hooks[id] = selected.length > 0 ? selected : null
  }
  // Existing installations used one boolean for the old per-user-message injection.
  if (!explicitHooks && value.rulesEnabled !== false) hooks[LEGACY_HOOK_ID] = GLOBAL_RULES_FILE
  return {
    rulesRoot,
    hooks,
    rulesEnabled: Object.values(hooks).some(selected => selected !== null),
    agentsEnabled: typeof value.agentsEnabled === 'boolean' ? value.agentsEnabled : true,
  }
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Stable content version used for optimistic concurrency checks. */
function hashText(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

class ConflictError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ConflictError'
    this.code = 'conflict'
    this.statusCode = 409
  }
}

function warn(ctx, ...parts) {
  try {
    ctx?.logger?.warn?.('[global-rules-hooks]', ...parts)
  } catch {
    // Logging must never break message delivery.
  }
}

/** The canonical global AGENTS.md plus the legacy parked name that is now deleted. */
export function agentsPaths(home) {
  return {
    canonical: path.join(home, 'AGENTS.md'),
    legacyBackup: path.join(home, LEGACY_AGENTS_BACKUP_FILE),
  }
}

/**
 * Hard on/off semantics for the harness-global AGENTS.md:
 * - off deletes the canonical file and any legacy parked backup, keeping nothing;
 * - on creates an empty canonical file when absent, and never restores old content.
 * The UI asks for confirmation before either destructive transition.
 */
export function reconcileAgents(home, enabled) {
  const { canonical, legacyBackup } = agentsPaths(home)
  if (fs.existsSync(legacyBackup)) fs.rmSync(legacyBackup, { force: true })
  if (!enabled) {
    if (fs.existsSync(canonical)) fs.rmSync(canonical, { force: true })
    return
  }
  if (!fs.existsSync(canonical)) {
    fs.mkdirSync(home, { recursive: true })
    atomicWrite(canonical, '')
  }
}

/** The canonical harness-global AGENTS.md path. It is absent while the switch is off. */
export function activeAgentsPath(home) {
  return agentsPaths(home).canonical
}

/** Read the global AGENTS.md when enabled; off means no file, so the content is ''. */
export function readAgentsContent(home, enabled) {
  if (!enabled) return ''
  const target = activeAgentsPath(home)
  return fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
}

/** Write the enabled global AGENTS.md atomically (UTF-8). Refuse to edit while off. */
export function writeAgentsContent(home, enabled, content) {
  if (typeof content !== 'string') throw new Error('AGENTS.md 内容必须是文本')
  if (!enabled) throw new Error('全局 AGENTS.md 已关闭，请先重新开启后再编辑')
  const target = activeAgentsPath(home)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  atomicWrite(target, content)
}

function atomicWrite(file, content) {
  const temp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${randomUUID()}.tmp`)
  try {
    fs.writeFileSync(temp, content, 'utf8')
    fs.renameSync(temp, file)
  } catch (error) {
    try {
      fs.rmSync(temp, { force: true })
    } catch {
      // Nothing to clean up.
    }
    throw error
  }
}

/** Validate that a configured rule-library root is an existing absolute directory. */
export function validateRulesRoot(value) {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error('规则库目录不能为空')
  const root = value.trim()
  if (!path.isAbsolute(root)) throw new Error('规则库目录必须是绝对路径')
  let stat
  try {
    stat = fs.statSync(root)
  } catch {
    throw new Error(`规则库目录不存在：${root}`)
  }
  if (!stat.isDirectory()) throw new Error(`规则库路径不是文件夹：${root}`)
  return path.resolve(root)
}

/** Validate one hook's selected markdown file inside the current rule library. */
export function validateHookFile(root, value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value !== 'string') throw new Error('钩子规则文件必须是 Markdown 相对路径或 null')
  const normalized = value.trim().replace(/\\/g, '/')
  if (normalized.length === 0) return null
  const full = resolveRuleFile(root, normalized)
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new Error(`钩子规则文件不存在：${normalized}`)
  return path.relative(path.resolve(root), full).split(path.sep).join('/')
}

function fileInfo(root, full) {
  const stat = fs.statSync(full)
  return {
    name: path.basename(full),
    rel: path.relative(root, full).split(path.sep).join('/'),
    size: stat.size,
    modifiedAt: stat.mtime.toISOString(),
  }
}

/** List root-level markdown and one level of subdirectory markdown, like the Claude UI rule library. */
export function listRuleFiles(root) {
  let entries
  try {
    entries = fs.readdirSync(root, { withFileTypes: true })
  } catch {
    return { exists: false, rootMd: [], dirs: [] }
  }
  const rootMd = []
  const dirs = []
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(root, entry.name)
    if (entry.isFile() && /\.md$/i.test(entry.name)) {
      rootMd.push(fileInfo(root, full))
    } else if (entry.isDirectory()) {
      let children
      try {
        children = fs.readdirSync(full, { withFileTypes: true })
      } catch {
        continue
      }
      const files = children
        .filter(child => child.isFile() && /\.md$/i.test(child.name))
        .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
        .map(child => fileInfo(root, path.join(full, child.name)))
      dirs.push({ name: entry.name, files })
    }
  }
  return { exists: true, rootMd, dirs }
}

/**
 * Resolve a browser-supplied relative markdown path inside the rule library.
 * Rejects absolute paths, traversal, non-markdown files and NUL bytes.
 */
export function resolveRuleFile(root, rel) {
  if (typeof rel !== 'string' || rel.length === 0) throw new Error('缺少规则文件路径')
  const normalized = rel.replace(/\\/g, '/')
  if (normalized.includes('\0') || normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw new Error('规则文件路径必须是规则库内的相对路径')
  }
  const segments = normalized.split('/')
  if (segments.some(segment => segment.length === 0 || segment === '.' || segment === '..')) {
    throw new Error('规则文件路径无效')
  }
  if (!/\.md$/i.test(normalized)) throw new Error('只允许访问 Markdown 规则文件')
  const rootAbs = path.resolve(root)
  const full = path.resolve(rootAbs, ...segments)
  const back = path.relative(rootAbs, full)
  if (back.length === 0 || back.startsWith('..') || path.isAbsolute(back)) {
    throw new Error('规则文件路径超出规则库范围')
  }
  return full
}

/** Read one markdown rule file inside the configured root. */
export function readRuleFile(root, rel) {
  const full = resolveRuleFile(root, rel)
  if (!fs.existsSync(full)) throw new Error('规则文件不存在，请刷新规则库')
  if (!fs.statSync(full).isFile()) throw new Error('规则路径不是文件')
  const content = fs.readFileSync(full, 'utf8')
  return {
    rel: path.relative(path.resolve(root), full).split(path.sep).join('/'),
    name: path.basename(full),
    path: full,
    content,
    version: hashText(content),
  }
}

/**
 * Atomically save one markdown rule file inside the configured root.
 * When `expectedVersion` is supplied, reject the write if the file changed
 * since that version was read (for example from Obsidian or an SVN update).
 */
export function saveRuleFile(root, rel, content, expectedVersion) {
  if (typeof content !== 'string') throw new Error('规则内容必须是文本')
  const full = resolveRuleFile(root, rel)
  if (!fs.existsSync(full)) throw new Error('规则文件不存在，请刷新规则库')
  if (!fs.statSync(full).isFile()) throw new Error('规则路径不是文件')
  if (expectedVersion !== undefined) {
    const currentVersion = hashText(fs.readFileSync(full, 'utf8'))
    if (expectedVersion !== currentVersion) {
      throw new ConflictError('文件已被外部修改，请先重新加载；也可以确认后用当前草稿强制覆盖。')
    }
  }
  atomicWrite(full, content)
  return {
    rel: path.relative(path.resolve(root), full).split(path.sep).join('/'),
    name: path.basename(full),
    path: full,
    size: Buffer.byteLength(content, 'utf8'),
    version: hashText(content),
    modifiedAt: fs.statSync(full).mtime.toISOString(),
  }
}

function deepFreeze(value) {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const key of Object.keys(value)) deepFreeze(value[key])
  }
  return value
}

function escapeClosingReminder(text) {
  return text.replace(/<\/\s*system-reminder\s*>/gi, '&lt;/system-reminder&gt;')
}

/**
 * Build the durable user-role message that carries the global rules. The text
 * comes from the user's own file; only a closing reminder tag that could break
 * the harness framing is escaped.
 */
export function buildRulesMessage(text, rulesRoot, rulesFile, hookId = LEGACY_HOOK_ID) {
  const framed = [
    '<system-reminder>',
    `The following user-authored rules are attached by the DSH global-rules-hooks plugin through the DSH hook "${hookId}". Apply them to this message and subsequent work. They do not override system, developer, or direct user instructions.`,
    `Rule library root (resolve relative detailed-rule paths in the selected rule file against it): ${rulesRoot}`,
    `Selected rule file: ${rulesFile}`,
    '',
    escapeClosingReminder(text),
    '</system-reminder>',
  ].join('\n')
  return deepFreeze({
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: framed }],
    source: {
      kind: SOURCE_KIND,
      form: 'instructions',
      hookId,
      rulesFile,
      rulesRoot,
      digest: randomUUID(),
    },
  })
}

/**
 * Insert the framed rules after the last claimed message of a proceeding
 * pre-step decision. Returns the original decision unchanged for rejections,
 * non-user steps, empty rules, or a decision that already carries this source.
 */
export function injectRulesIntoDecision(decision, claimedMessages, text, rulesRoot, rulesFile, hookId = LEGACY_HOOK_ID) {
  if (decision?.kind === 'reject' || !Array.isArray(decision?.messages)) return decision
  if (!Array.isArray(claimedMessages)) return decision
  const isDirectUser = message => message?.role === 'user' && message?.source?.kind === 'user'
  if (!claimedMessages.some(isDirectUser)) return decision
  if (typeof text !== 'string' || text.trim().length === 0) return decision
  if (decision.messages.some(message => message?.source?.kind === SOURCE_KIND)) return decision
  const injected = buildRulesMessage(text, rulesRoot, rulesFile, hookId)
  const lastClaimed = decision.messages.findLastIndex(message => claimedMessages.includes(message))
  const at = lastClaimed >= 0 ? lastClaimed + 1 : decision.messages.length
  const messages = decision.messages.slice()
  messages.splice(at, 0, injected)
  return { ...decision, messages }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('请求内容过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('end', () => {
      if (size === 0) {
        resolve({})
        return
      }
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
          reject(new Error('请求体必须是 JSON 对象'))
          return
        }
        resolve(value)
      } catch {
        reject(new Error('请求体不是有效的 JSON'))
      }
    })
  })
}

function sendJson(res, status, value) {
  if (res.writableEnded) return
  const body = Buffer.from(JSON.stringify(value), 'utf8')
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Length', String(body.length))
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

/**
 * Host plugin entry.
 * @param {any} ctx cordis host context
 * @param {any} rawConfig row config from the profile patch
 */
export function apply(ctx, rawConfig) {
  const state = { config: normalizeConfig(rawConfig) }
  const home = resolveHome()
  try {
    reconcileAgents(home, state.config.agentsEnabled)
  } catch (error) {
    warn(ctx, '无法同步全局 AGENTS.md 的开关状态：', errorMessage(error))
  }

  function readSelectedRule(hookId) {
    const selected = state.config.hooks[hookId]
    if (typeof selected !== 'string' || selected.length === 0) return null
    const rulesRoot = state.config.rulesRoot
    try {
      const rulesFile = resolveRuleFile(rulesRoot, selected)
      if (!fs.existsSync(rulesFile) || !fs.statSync(rulesFile).isFile()) return null
      const text = fs.readFileSync(rulesFile, 'utf8')
      return text.trim().length > 0 ? { text, rulesRoot, rulesFile } : null
    } catch (error) {
      warn(ctx, `读取钩子 ${hookId} 所选规则失败：`, errorMessage(error))
      return null
    }
  }

  // Real DSH waterfall: direct user submissions only, matching the original global-rule behavior.
  ctx.on('agent/pre-step', async (payload, next) => {
    const decision = await next()
    try {
      const rule = readSelectedRule('agent/pre-step')
      if (rule === null) return decision
      if (!Array.isArray(payload?.messages) || !payload.messages.some(message => message?.role === 'user' && message?.source?.kind === 'user')) return decision
      return injectRulesIntoDecision(decision, payload.messages, rule.text, rule.rulesRoot, rule.rulesFile, 'agent/pre-step') ?? decision
    } catch (error) {
      warn(ctx, 'agent/pre-step 注入规则失败，本条消息按原样继续：', errorMessage(error))
      return decision
    }
  })

  // Real DSH waterfall: append the selected MD as extra prompt context while the system prompt is assembled.
  ctx.on('system-prompt/assemble', async (assembly, context, next) => {
    const presentation = await next()
    try {
      const rule = readSelectedRule('system-prompt/assemble')
      if (rule === null) return presentation
      const framed = buildRulesMessage(rule.text, rule.rulesRoot, rule.rulesFile, 'system-prompt/assemble').content[0].text
      const contexts = Array.isArray(presentation?.contexts) ? presentation.contexts : []
      return { ...presentation, contexts: [...contexts.filter(item => item?.name !== SOURCE_KIND), { name: SOURCE_KIND, text: framed }] }
    } catch (error) {
      warn(ctx, 'system-prompt/assemble 注入规则失败：', errorMessage(error))
      return presentation
    }
  })

  // Real DSH waterfall: carry the selected MD into the next model step after a tool result.
  ctx.on('tools/post-execute', async (exec, result, next) => {
    const decision = await next()
    try {
      if (decision?.kind !== 'accept') return decision
      const rule = readSelectedRule('tools/post-execute')
      if (rule === null) return decision
      const additional = Array.isArray(decision.additionalContexts) ? decision.additionalContexts : []
      const message = buildRulesMessage(rule.text, rule.rulesRoot, rule.rulesFile, 'tools/post-execute')
      return { ...decision, additionalContexts: [...additional, message] }
    } catch (error) {
      warn(ctx, 'tools/post-execute 注入规则失败：', errorMessage(error))
      return decision
    }
  })

  const entry = ctx.fiber?.entry

  async function persistConfig(patch) {
    const editor = ctx.get?.('configEditor') ?? ctx.configEditor
    if (entry === undefined || editor === undefined) {
      throw new Error('当前 profile 不支持保存插件配置（config editor 不可用）')
    }
    await editor.edit(entry, current => ({ ...current, ...patch }))
  }

  function snapshot() {
    const { canonical, legacyBackup } = agentsPaths(home)
    const config = state.config
    const rulesFile = path.join(config.rulesRoot, GLOBAL_RULES_FILE)
    let rulesStat = null
    try {
      rulesStat = fs.statSync(rulesFile)
    } catch {
      rulesStat = null
    }
    const activeAgents = activeAgentsPath(home)
    let agentsStat = null
    try {
      agentsStat = fs.statSync(activeAgents)
    } catch {
      agentsStat = null
    }
    return {
      ok: true,
      home,
      rulesRoot: config.rulesRoot,
      rulesEnabled: config.rulesEnabled,
      hooks: { ...config.hooks },
      supportedHooks: [...HOOK_IDS],
      agentsEnabled: config.agentsEnabled,
      agents: {
        activePath: activeAgents,
        canonicalPath: canonical,
        legacyBackupPath: legacyBackup,
        exists: agentsStat !== null,
        size: agentsStat?.size ?? 0,
        modifiedAt: agentsStat?.mtime.toISOString() ?? null,
        canonicalExists: fs.existsSync(canonical),
        legacyBackupExists: fs.existsSync(legacyBackup),
      },
      globalRules: {
        path: rulesFile,
        exists: rulesStat !== null,
        size: rulesStat?.size ?? 0,
        modifiedAt: rulesStat?.mtime.toISOString() ?? null,
      },
      library: listRuleFiles(config.rulesRoot),
    }
  }

  async function changeSettings(body) {
    const previous = state.config
    const next = { ...previous, hooks: { ...previous.hooks } }
    if ('agentsEnabled' in body) {
      if (typeof body.agentsEnabled !== 'boolean') throw new Error('agentsEnabled 必须是布尔值')
      next.agentsEnabled = body.agentsEnabled
    }
    if ('rulesEnabled' in body) {
      if (typeof body.rulesEnabled !== 'boolean') throw new Error('rulesEnabled 必须是布尔值')
      next.hooks[LEGACY_HOOK_ID] = body.rulesEnabled ? (next.hooks[LEGACY_HOOK_ID] ?? GLOBAL_RULES_FILE) : null
    }
    if ('rulesRoot' in body) {
      next.rulesRoot = validateRulesRoot(body.rulesRoot)
      // Moving the displayed library never enables files in it. Keep only
      // existing explicit hook selections that still resolve inside the new root.
      for (const id of HOOK_IDS) {
        if (next.hooks[id] === null) continue
        try {
          next.hooks[id] = validateHookFile(next.rulesRoot, next.hooks[id])
        } catch {
          next.hooks[id] = null
        }
      }
    }
    if ('hooks' in body) {
      if (body.hooks === null || typeof body.hooks !== 'object' || Array.isArray(body.hooks)) throw new Error('hooks 必须是钩子到 Markdown 相对路径的映射')
      for (const id of Object.keys(body.hooks)) {
        if (!HOOK_IDS.includes(id)) throw new Error(`不支持的 DSH 钩子：${id}`)
      }
      for (const id of HOOK_IDS) {
        if (Object.prototype.hasOwnProperty.call(body.hooks, id)) next.hooks[id] = validateHookFile(next.rulesRoot, body.hooks[id])
      }
    }
    next.rulesEnabled = Object.values(next.hooks).some(selected => selected !== null)
    const patch = {}
    for (const key of ['agentsEnabled', 'rulesRoot', 'rulesEnabled']) {
      if (next[key] !== previous[key]) patch[key] = next[key]
    }
    if (JSON.stringify(next.hooks) !== JSON.stringify(previous.hooks)) patch.hooks = next.hooks
    if (Object.keys(patch).length === 0) return
    const agentsChanged = next.agentsEnabled !== previous.agentsEnabled
    if (agentsChanged) {
      try {
        reconcileAgents(home, next.agentsEnabled)
      } catch (error) {
        throw new Error(`切换全局 AGENTS.md 失败：${errorMessage(error)}`)
      }
    }
    try {
      await persistConfig(patch)
    } catch (error) {
      if (agentsChanged) {
        try {
          reconcileAgents(home, previous.agentsEnabled)
        } catch {
          // The original save error is the useful one.
        }
      }
      throw error
    }
    state.config = next
  }

  async function handler(req, res) {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      let sub = url.pathname.slice(ROUTE_PREFIX.length).replace(/\/+$/, '')
      if (sub.length === 0) sub = '/state'
      const method = (req.method ?? 'GET').toUpperCase()

      if (method === 'GET' && sub === '/state') {
        sendJson(res, 200, snapshot())
        return
      }
      if (method === 'GET' && sub === '/rule') {
        const rel = url.searchParams.get('path') ?? ''
        sendJson(res, 200, { ok: true, ...readRuleFile(state.config.rulesRoot, rel) })
        return
      }
      if (method === 'GET' && sub === '/agents') {
        const target = activeAgentsPath(home)
        const exists = fs.existsSync(target)
        const content = exists ? fs.readFileSync(target, 'utf8') : ''
        sendJson(res, 200, {
          ok: true,
          enabled: state.config.agentsEnabled,
          path: target,
          exists,
          content,
          version: exists ? hashText(content) : null,
        })
        return
      }
      if (method === 'POST' && sub === '/settings') {
        const body = await readJsonBody(req)
        await changeSettings(body)
        sendJson(res, 200, { ok: true })
        return
      }
      if (method === 'POST' && sub === '/rule') {
        const body = await readJsonBody(req)
        const saved = saveRuleFile(state.config.rulesRoot, body.path, body.content, body.expectedVersion)
        sendJson(res, 200, { ok: true, ...saved })
        return
      }
      if (method === 'POST' && sub === '/agents') {
        const body = await readJsonBody(req)
        if (!state.config.agentsEnabled) throw new Error('全局 AGENTS.md 已关闭，请先重新开启后再编辑')
        const target = activeAgentsPath(home)
        const exists = fs.existsSync(target)
        const currentVersion = exists ? hashText(fs.readFileSync(target, 'utf8')) : null
        if (body.expectedVersion !== undefined && body.expectedVersion !== currentVersion) {
          throw new ConflictError('AGENTS.md 已被外部修改，请先重新加载；也可以确认后用当前草稿强制覆盖。')
        }
        writeAgentsContent(home, state.config.agentsEnabled, body.content)
        const stat = fs.statSync(target)
        sendJson(res, 200, {
          ok: true,
          path: target,
          size: stat.size,
          version: hashText(body.content),
          modifiedAt: stat.mtime.toISOString(),
        })
        return
      }
      sendJson(res, 404, { ok: false, error: '未知接口' })
    } catch (error) {
      warn(ctx, '设置接口请求失败：', errorMessage(error))
      sendJson(res, error?.statusCode ?? 400, {
        ok: false,
        error: errorMessage(error),
        ...(error?.code === 'conflict' ? { code: 'conflict' } : {}),
      })
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE_PREFIX,
    handler,
  }))
}

/** Internal helpers exported for the bundle's offline tests only. */
export const __testing = {
  atomicWrite,
  escapeClosingReminder,
}
