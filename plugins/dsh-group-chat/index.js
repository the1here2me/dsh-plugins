/**
 * dsh-group-chat — Host half.
 *
 * Group chat is a routing layer over real DSH sessions: bind sessions as
 * members, route user messages, keep a SQLite task board, and wake a member's
 * own Agent when it has something to do. Each member keeps its own history.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { GroupStore, KINDS, ENTRY_KINDS, validateName, validateText, validateRoleTitle, now, mapTask } from './store.js'
import { parseMentions, routeUserMessage, stripMentions, STATE_LABELS, KIND_LABELS, senderLabel, TASK_END_STATES } from './core.js'

export const name = 'group-chat'
export const inject = ['webServer']
export const ROUTE_PREFIX = '/__dsh-group-chat'
const MAX_BODY_BYTES = 256 * 1024
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DB = 'data/group-chat.db'
const MAX_HOPS = 8
export const TOOL_NAMES = ['group_list', 'group_inbox', 'group_say', 'group_task_create', 'group_task_claim', 'group_task_get', 'group_task_list', 'group_task_enter', 'group_task_message']
const TASK_STATES = ['awaiting_confirm', 'open', 'in_progress', 'submitted', 'returned', 'done', 'cancelled']

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function warn(ctx, ...parts) {
  try { ctx?.logger?.warn?.('[group-chat]', ...parts) } catch { /* logging must never break a request */ }
}

export function normalizeConfig(raw) {
  const config = raw !== null && typeof raw === 'object' ? raw : {}
  const databasePath = typeof config.databasePath === 'string' && config.databasePath.trim().length > 0
    ? path.resolve(config.databasePath.trim())
    : path.join(PLUGIN_DIR, DEFAULT_DB)
  return { databasePath }
}

/**
 * The workspace-tree plugin hides sessions it deleted through a local tombstone
 * file until DSH releases the live in-memory Session. Read the same tombstones
 * (read-only) so the group-chat pull list never offers deleted ghosts.
 */
function deletedSessionIds(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  const home = path.resolve(configured.length > 0 ? configured : path.join(os.homedir(), '.dsh'))
  const file = path.join(home, 'workspace-tree', 'deleted-sessions.json')
  try {
    const value = JSON.parse(fs.readFileSync(file, 'utf8'))
    return new Set(Array.isArray(value) ? value.filter(item => typeof item === 'string') : [])
  } catch {
    return new Set()
  }
}

/** Pull candidates: real persisted/live sessions only, never empty drafts or deleted ghosts. */
export function selectPullableSessions(items, deletedIds = new Set()) {
  return (Array.isArray(items) ? items : []).filter(item =>
    item !== null && typeof item === 'object' &&
    typeof item.sessionId === 'string' && item.sessionId.length > 0 &&
    item.origin !== 'subagent' && item.origin !== 'side' &&
    item.blank !== true &&
    !deletedIds.has(item.sessionId))
}

/** Human-readable fallback for a real session that has not received a title yet. */
export function sessionDisplayTitle(item) {
  const raw = item?.projections?.values?.title
  const title = typeof raw === 'string' ? raw.trim() : ''
  if (title.length > 0) return title
  const cwd = typeof item?.cwd === 'string' && item.cwd.trim().length > 0 ? item.cwd : ''
  const folder = cwd ? path.basename(cwd) : ''
  const id = typeof item?.sessionId === 'string' ? item.sessionId : ''
  const shortId = id.length > 8 ? id.slice(-8) : id
  return `${folder || '会话'} · ${shortId}`
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) { reject(new Error('请求内容过大')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('end', () => {
      if (size === 0) { resolve({}); return }
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('not object')
        resolve(value)
      } catch { reject(new Error('请求体不是有效的 JSON 对象')) }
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

export function validateTaskId(raw) {
  const id = String(raw ?? '').trim()
  if (!/^\d{4,}$/.test(id)) throw new Error('任务 ID 应为数字，例如 0001')
  return id
}

/** Rules attached to newly created members only; pulled sessions never receive this text. */
export const MEMBER_POLICY = [
  '你在一个 DSH 群聊中作为成员工作。群聊只是调度层，你仍然使用自己的会话上下文与工作目录。',
  '接到 @ 或任务时用群聊工具处理：先 group_inbox 看消息；被分配到任务时用 group_task_claim 接取；完成后用 group_task_enter 写 delivery 交付。',
  '需要提问或反馈用 group_task_enter 的 question；只有任务发布方可以 accepted 或 rejected。',
  '普通消息用 group_say，@成员名 可通知对方，@用户 通知用户。不要用纯聊天消息代替任务交付。',
  '任务进度以任务区的记录为准，不要只在聊天里汇报。',
].join('\n')

/**
 * Convert the compact author form ({ required: true } inside a property) into
 * the raw JSON Schema that ctx.tools.register accepts: required is a separate
 * string list on the object node and every object is closed.
 */
export function toRawParameters(spec) {
  const properties = {}
  const required = []
  for (const [key, value] of Object.entries(spec?.properties ?? {})) {
    const { required: isRequired, ...rest } = value
    if (isRequired === true) required.push(key)
    properties[key] = rest
  }
  return { type: 'object', properties, ...(required.length > 0 ? { required } : {}), additionalProperties: false }
}

/** Tool outputs must be lossless JSON: drop undefined object fields and normalize undefined array slots. */
export function toLosslessJson(value) {
  if (value === undefined) return null
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(toLosslessJson)
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) out[key] = toLosslessJson(item)
  }
  return out
}

/** Plain JSON-schema tool definitions: no Harness package imports are needed. */
export function buildTools(actions) {
  const tool = (spec) => ({
    name: spec.name,
    description: spec.description,
    parameters: toRawParameters(spec.parameters),
    output: { schema: { type: 'object' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    execute: async (args, exec) => toLosslessJson(await spec.execute(args, exec)),
  })
  return [
    tool({
      name: 'group_list',
      description: 'List your group chat, the tasks currently assigned to you, and the drafts waiting for the user to confirm.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      execute: async (_args, exec) => actions.list(exec.agent),
    }),
    tool({
      name: 'group_inbox',
      description: 'Read recent messages of your group and its open tasks. Check this after a group notification before acting.',
      parameters: {
        type: 'object',
        properties: { group_id: { type: 'string', description: 'Group id; omit to use your own group.' }, limit: { type: 'integer', description: 'Recent messages to read, 1-40, default 20.' } },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.inbox(exec.agent, args),
    }),
    tool({
      name: 'group_say',
      description: 'Send a chat message to your group. Mention a member with @name to wake them; use @用户 to notify the user.',
      parameters: {
        type: 'object',
        properties: {
          group_id: { type: 'string', description: 'Group id; omit to use your own group.' },
          text: { type: 'string', required: true, description: 'Message text, 1-4000 characters.' },
          task_id: { type: 'string', description: 'Optional related task id such as 0001.' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.say(exec.agent, args),
    }),
    tool({
      name: 'group_task_create',
      description: 'Draft a task for the user to confirm. Nothing is sent to the assignee until the user confirms the card. Use this to assign work instead of mentioning someone in chat.',
      parameters: {
        type: 'object',
        properties: {
          group_id: { type: 'string' },
          title: { type: 'string', required: true, description: 'Short task title.' },
          brief: { type: 'string', required: true, description: 'Complete instructions and acceptance criteria for the assignee.' },
          assignee_name: { type: 'string', required: true, description: 'Group member name of the assignee.' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.taskCreate(exec.agent, args),
    }),
    tool({
      name: 'group_task_claim',
      description: 'Accept a task assigned to you and read its full instructions and latest entries.',
      parameters: {
        type: 'object',
        properties: { task_id: { type: 'string', required: true, description: 'Task id, digits only.' } },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.taskClaim(exec.agent, args),
    }),
    tool({
      name: 'group_task_get',
      description: 'Read one task with its full instructions and entries (questions, replies, deliveries, decisions). Only its publisher, assignee and the coordinator may read it.',
      parameters: {
        type: 'object',
        properties: {
          task_id: { type: 'string', required: true, description: 'Task id, digits only.' },
          limit: { type: 'integer', description: 'Entries to return, newest first, 1-50, default 20.' },
          before_id: { type: 'integer', description: 'Return entries older than this entry id.' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.taskGet(exec.agent, args),
    }),
    tool({
      name: 'group_task_list',
      description: 'List tasks of your group as one-line summaries, newest updated first, with paging.',
      parameters: {
        type: 'object',
        properties: {
          group_id: { type: 'string' },
          limit: { type: 'integer', description: 'Page size, 1-50, default 20.' },
          offset: { type: 'integer', description: 'Rows to skip.' },
          state: { type: 'string', enum: TASK_STATES, description: 'Optional state filter.' },
          mine: { type: 'boolean', description: 'Only tasks assigned to you.' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.taskList(exec.agent, args),
    }),
    tool({
      name: 'group_task_enter',
      description: 'Append an entry to a task you are involved in. The kind decides what happens next: delivery -> publisher reviews; rejected -> assignee fixes and delivers again; accepted -> done (publisher only).',
      parameters: {
        type: 'object',
        properties: {
          task_id: { type: 'string', required: true },
          kind: { type: 'string', required: true, enum: ENTRY_KINDS },
          body: { type: 'string', required: true, description: 'Entry text, 1-30000 characters.' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.taskEnter(exec.agent, args),
    }),
    tool({
      name: 'group_task_message',
      description: 'Send a message about a task. With mention omitted it notifies the user; with mention set to a member name it wakes that member.',
      parameters: {
        type: 'object',
        properties: {
          task_id: { type: 'string', required: true },
          text: { type: 'string', required: true, description: 'Message text.' },
          mention: { type: 'string', description: 'Optional member name to notify; omit to notify the user.' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => actions.taskMessage(exec.agent, args),
    }),
  ]
}

export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const store = new GroupStore(config.databasePath)

  const membersBySession = new Map()
  for (const member of store.allMembers()) membersBySession.set(member.sessionId, member)
  const refreshMembers = () => {
    membersBySession.clear()
    for (const member of store.allMembers()) membersBySession.set(member.sessionId, member)
  }

  function controller() {
    return ctx.get?.('sessionController') ?? ctx.sessionController
  }

  async function resolveAgent(sessionId) {
    const controllerValue = controller()
    if (controllerValue?.resolveAgent) {
      const result = await controllerValue.resolveAgent(sessionId)
      if (result && result.error) throw new Error(result.error.message ?? '无法唤醒会话')
      if (result && result.agent) return result.agent
      if (result && typeof result.followup === 'function') return result
    }
    const agents = ctx.get?.('agents') ?? ctx.agents
    const live = agents?.get?.(sessionId)
    if (live) return live
    throw new Error('会话当前不可用，可能已被删除或正在别处使用')
  }

  /**
   * Deliver one short notification into a member's own session using the same
   * public session controller the GUI uses. Returns true only when the host
   * accepted the prompt. Message text is never written into the notice store.
   */
  async function deliverToMember(member, text, meta) {
    const hop = meta.hop ?? 0
    if (hop > MAX_HOPS) { notifyUser(`任务 #${meta.taskId ?? ''} 的自动消息往返过多，已暂停投递，请打开群聊处理。`, meta.taskId); return false }
    const controllerValue = controller()
    if (typeof controllerValue?.prompt !== 'function') {
      warn(ctx, '会话服务不可用，无法投递群聊消息')
      return false
    }
    try {
      const requestId = `group-chat:${meta.reason}:${meta.taskId ?? ''}:${meta.entryId ?? ''}:${randomUUID()}`
      const result = await controllerValue.prompt({ requestId, sessionId: member.sessionId, mode: 'queue', content: [{ type: 'text', text }] }, AbortSignal.timeout(30000))
      if (result && result.accepted === true) return true
      warn(ctx, `投递到会话 ${member.sessionId} 未被接受`)
      return false
    } catch (error) {
      warn(ctx, `投递到会话 ${member.sessionId} 失败：`, errorMessage(error))
      return false
    }
  }

  const notifyUser = (text, taskId) => {
    const clipped = Array.from(String(text)).slice(0, 400).join('')
    store.addNotice(clipped, taskId ?? null)
  }

  function toEntryView(entry) {
    return { id: entry.id, kind: entry.kind, kindLabel: KIND_LABELS[entry.kind] ?? entry.kind, author: entry.authorName, body: entry.body, at: entry.createdAt }
  }

  function taskView(task, detail = false) {
    if (!task) return null
    const base = { id: task.id, groupId: task.groupId, title: task.title, state: task.state, stateLabel: STATE_LABELS[task.state], publisher: task.publisherName, assignee: task.assigneeName, round: task.round, updatedAt: task.updatedAt }
    if (task.state === 'awaiting_confirm') base.briefPreview = task.brief.length > 300 ? task.brief.slice(0, 300) + '…' : task.brief
    if (!detail) return base
    return { ...base, brief: task.brief, publisherSessionId: task.publisherSessionId, assigneeSessionId: task.assigneeSessionId, createdAt: task.createdAt, acceptedAt: task.acceptedAt, submittedAt: task.submittedAt, closedAt: task.closedAt, canReview: task.state === 'submitted' && task.publisherSessionId === 'user', isUserPublisher: task.publisherSessionId === 'user' }
  }

  function canSeeTask(member, task) {
    if (task.publisherSessionId === member.sessionId) return 'publisher'
    if (task.state === 'awaiting_confirm') return undefined // draft is invisible to everyone except publisher/coordinator until the user confirms
    if (task.assigneeSessionId === member.sessionId) return 'assignee'
    if (member.isCoordinator) return 'coordinator'
    return undefined
  }

  function requireAgent(caller) {
    if (!caller || typeof caller.id !== 'string') throw new Error('该工具只能在会话中调用')
    return caller
  }

  function memberOf(caller) {
    requireAgent(caller)
    const member = membersBySession.get(caller.id) ?? store.memberBySession(caller.id)
    if (!member) throw new Error('当前会话不在任何群聊中')
    return member
  }

  /** Persisted per-task hop accounting: survives restarts and stops ping-pong between agents. */
  function bumpHop(taskId) {
    return store.bumpCounter(`task:${taskId}:hop`)
  }
  function resetTaskFuse(taskId) {
    store.resetCounter(`task:${taskId}:hop`)
    const task = store.getTask(taskId)
    if (task) store.resetCounter(`group:${task.groupId}:say`)
  }
  function bumpSay(groupId) {
    return store.bumpCounter(`group:${groupId}:say`)
  }
  function currentHop(taskId) {
    return store.getCounter(`task:${taskId}:hop`)
  }

  const actions = {
    async list(caller) {
      const member = memberOf(caller)
      const group = store.getGroup(member.groupId)
      const mine = store.db.prepare("SELECT * FROM tasks WHERE assignee_session_id = ? AND state IN ('open','returned') ORDER BY updated_at DESC").all(caller.id).map(row => taskView(row))
      const published = store.db.prepare("SELECT * FROM tasks WHERE publisher_session_id = ? AND state NOT IN ('done','cancelled') ORDER BY updated_at DESC").all(caller.id).map(row => taskView(row))
      return { you: { name: member.name, role: member.role, isCoordinator: member.isCoordinator, kind: member.kind }, group: { id: group.id, name: group.name }, assignedToYou: mine, publishedByYou: published }
    },

    async inbox(caller, args = {}) {
      const member = memberOf(caller)
      const group = store.getGroup(member.groupId)
      const limit = Math.min(40, Math.max(1, Number.isInteger(args.limit) ? args.limit : 20))
      const rows = store.db.prepare('SELECT * FROM messages WHERE group_id = ? ORDER BY id DESC LIMIT ?').all(group.id, limit).reverse()
      const messages = rows.map(row => ({ id: row.id, from: senderLabel(row.sender_type, row.sender_name), text: row.text, at: row.created_at, kind: row.kind, taskId: row.task_id ?? undefined }))
      const tasks = store.db.prepare('SELECT * FROM tasks WHERE group_id = ? ORDER BY updated_at DESC LIMIT 20').all(group.id).map(row => taskView(mapTask(row))).filter(task => task.state !== 'awaiting_confirm' || task.publisher === member.name || member.isCoordinator)
      return { group: { id: group.id, name: group.name }, you: member.name, messages, activeTasks: tasks }
    },

    async say(caller, args = {}) {
      const member = memberOf(caller)
      const group = store.getGroup(member.groupId)
      const text = validateText(args.text, { field: '消息内容', max: 4000 })
      const hop = bumpSay(group.id)
      if (hop > MAX_HOPS) { notifyUser(`群聊「${group.name}」的自动消息往返过多，已暂停机器人之间的投递，请在群里回复后继续。`, undefined); throw new Error('群内自动消息往返多，已停止继续投递，请用户介入') }
      const members = store.listMembers(group.id)
      const { members: mentioned, mentionsUser } = parseMentions(text, members)
      const sender = store.insertMessage({ groupId: group.id, senderType: 'member', senderMemberId: member.id, senderSessionId: member.sessionId, senderName: member.name, text, mentions: mentioned.map(item => item.id), mentionsUser, kind: 'message', taskId: typeof args.task_id === 'string' ? args.task_id : null, hop })
      const deliveries = []
      for (const target of mentioned) {
        if (target.id === member.id) continue
        const delivered = await deliverToMember(target, `[群聊] ${member.name} 在群里提到了你。请调用 group_inbox 查看最新消息，按要求处理，并用 group_say @${member.name} 反馈结果。`, { reason: 'mention', hop })
        deliveries.push({ to: target.name, delivered })
      }
      if (mentionsUser) notifyUser(`[群聊] ${member.name} 在「${group.name}」提到了你，请打开群聊查看。`, typeof args.task_id === 'string' ? args.task_id : undefined)
      return { messageId: sender.id, delivered: deliveries }
    },

    async taskCreate(caller, args = {}) {
      const member = memberOf(caller)
      if (!member.isCoordinator) throw new Error('只有管家（协调员）可以整理用户需求并提交待确认任务')
      const group = store.getGroup(member.groupId)
      const title = validateText(args.title, { field: '任务标题', max: 160 })
      const brief = validateText(args.brief, { field: '任务说明', max: 28000 })
      const assigneeName = validateName(args.assignee_name, { field: '接收方名称', max: 40 })
      const members = store.listMembers(group.id)
      const assignee = members.find(item => item.name.toLowerCase() === assigneeName.toLowerCase())
      if (!assignee) throw new Error(`群内没有成员「${assigneeName}」`)
      if (assignee.sessionId === caller.id) throw new Error('不能给自己分配任务')
      if (assignee.isCoordinator) throw new Error('管家（协调员）只负责分配与跟进，不接收执行任务')
      const task = store.createTaskDraft({ groupId: group.id, title, brief, publisherSessionId: caller.id, publisherName: member.name, assigneeSessionId: assignee.sessionId, assigneeName: assignee.name })
      notifyUser(`[待确认任务] ${group.name} · 任务 #${task.id}「${title}」拟交给 ${assignee.name}。请打开群聊任务区核对并确认或取消；确认前不会通知接收方。`, task.id)
      return { task: taskView(task), next: '已生成待确认任务；等待用户在群任务面板确认后才会通知接收方。任务区之外不会出现这条记录。' }
    },

    async taskClaim(caller, args = {}) {
      const member = memberOf(caller)
      const task = store.requireTask(validateTaskId(args.task_id))
      if (task.assigneeSessionId !== caller.id) throw new Error('该任务没有分配给你')
      if (task.groupId !== member.groupId) throw new Error('该任务不属于你的群聊')
      if (task.state === 'awaiting_confirm') throw new Error('任务还在等待用户确认，暂不能接取')
      if (task.state === 'cancelled') throw new Error('任务被取消')
      if (task.state === 'done') throw new Error('任务已完成')
      let current = task
      let lastEntry
      if (task.state === 'open' || task.state === 'returned') {
        current = store.setTaskState(task.id, 'in_progress', { acceptedAt: now() })
        lastEntry = store.addEntry(task.id, 'claim', caller.id, member.name, '已接取任务，开始执行。')
        notifyUser(`${member.name} 已接取任务 #${task.id}「${task.title}」，当前${STATE_LABELS[current.state]}。`, task.id)
      }
      const entries = store.listEntries(task.id).slice(-10).map(toEntryView)
      const next = current.state === 'submitted' ? '任务已交付，等待发布方确认；如需修改按退回意见处理。' : '按要求执行：progress 写进展，question 提问，delivery 交付。'
      return { task: { ...taskView(current, true), entries }, next }
    },

    async taskGet(caller, args = {}) {
      const member = memberOf(caller)
      const task = store.requireTask(validateTaskId(args.task_id))
      const role = canSeeTask(member, task)
      if (!role) throw new Error('你无权查看这个任务')
      if (task.groupId !== member.groupId) throw new Error('该任务不属于你的群聊')
      const limit = Math.min(50, Math.max(1, Number.isInteger(args.limit) ? args.limit : 20))
      const before = Number.isInteger(args.before_id) ? args.before_id : Number.MAX_SAFE_INTEGER
      const rows = store.db.prepare('SELECT * FROM task_entries WHERE task_id = ? AND id < ? ORDER BY id DESC LIMIT ?').all(task.id, before, limit + 1)
      const hasMore = rows.length > limit
      const entries = rows.slice(0, limit).reverse().map(toEntryView)
      return { task: taskView(task, true), yourRole: role, entries, hasMore, nextBeforeId: hasMore ? entries[0]?.id : undefined }
    },

    async taskList(caller, args = {}) {
      const member = memberOf(caller)
      const group = store.getGroup(member.groupId)
      const limit = args.limit === 10 ? 10 : 20
      const offset = Math.max(0, Number.isInteger(args.offset) ? args.offset : 0)
      const state = typeof args.state === 'string' && args.state.length > 0 ? args.state : undefined
      const mine = args.mine === true
      const clauses = ['group_id = ?']
      const params = [group.id]
      if (state) { clauses.push('state = ?'); params.push(state) }
      if (mine) { clauses.push('assignee_session_id = ?'); params.push(caller.id) }
      // Drafts awaiting user confirmation are visible only to their publisher and the coordinator.
      if (!member.isCoordinator) { clauses.push("(state <> 'awaiting_confirm' OR publisher_session_id = ?)"); params.push(caller.id) }
      const where = clauses.join(' AND ')
      const total = Number(store.db.prepare(`SELECT COUNT(*) AS n FROM tasks WHERE ${where}`).get(...params).n)
      const rows = store.db.prepare(`SELECT * FROM tasks WHERE ${where} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset)
      return { total, offset, limit, hasMore: offset + rows.length < total, tasks: rows.map(row => taskView(mapTask(row))) }
    },

    async taskEnter(caller, args = {}) {
      const member = memberOf(caller)
      const task = store.requireTask(validateTaskId(args.task_id))
      if (task.groupId !== member.groupId) throw new Error('该任务不属于你的群聊')
      const kind = String(args.kind ?? '')
      if (!ENTRY_KINDS.includes(kind)) throw new Error('记录类型无效')
      if (kind === 'claim') {
        const result = await actions.taskClaim(caller, { task_id: task.id })
        return { task: taskView(result.task), entry: result.task.entries.at(-1), next: result.next }
      }
      const role = canSeeTask(member, task)
      if (!role) throw new Error('你无权操作这个任务')
      const isPublisher = task.publisherSessionId === caller.id
      const isAssignee = task.assigneeSessionId === caller.id
      if (kind === 'delivery' && !isAssignee) throw new Error('只有接收方可以交付')
      if (kind === 'accepted' && !isPublisher) throw new Error('只有任务发布方可以确认通过')
      if (kind === 'rejected' && !isPublisher) throw new Error('只有任务发布方可以退回')
      if ((kind === 'accepted' || kind === 'rejected') && task.state !== 'submitted') throw new Error('只有待确认交付的任务可以通过或退回')
      if ((kind === 'progress' || kind === 'delivery') && !isAssignee) throw new Error('只有接收方可以写进展或交付')
      if (kind === 'claim') throw new Error('请使用 group_task_claim 接取任务')
      if (kind === 'delivery' && task.state !== 'in_progress' && task.state !== 'returned') throw new Error('只有执行中的任务可以交付')
      if (TASK_END_STATES.has(task.state) && kind !== 'comment') throw new Error(`任务已${STATE_LABELS[task.state]}，不能再改动`)
      const body = validateText(args.body, { field: '记录内容', max: 28000 })
      // Every automatically waking entry consumes the persistent per-task hop budget.
      const wakes = ['question', 'reply', 'delivery', 'rejected'].includes(kind)
      const hop = wakes ? bumpHop(task.id) : 0
      if (wakes && hop > MAX_HOPS) {
        notifyUser(`任务 #${task.id}「${task.title}」的自动消息往返过多，已暂停自动投递，请在群聊任务区处理。`, task.id)
        throw new Error('群内自动消息往返过多，已停止继续投递，请用户介入')
      }
      let current = task
      if (kind === 'delivery') current = store.setTaskState(task.id, 'submitted', { submittedAt: now(), round: task.round + 1 })
      if (kind === 'rejected') current = store.setTaskState(task.id, 'returned')
      if (kind === 'accepted') current = store.setTaskState(task.id, 'done', { closedAt: now() })
      const entry = store.addEntry(task.id, kind, caller.id, member.name, body)
      const deliveries = await afterEntry(task, current, entry, caller)
      return { task: taskView(store.getTask(task.id)), entry: toEntryView(entry), deliveries, next: nextHint(kind, current) }
    },

    async taskMessage(caller, args = {}) {
      const member = memberOf(caller)
      const task = store.requireTask(validateTaskId(args.task_id))
      if (task.groupId !== member.groupId) throw new Error('该任务不属于你的群聊')
      const text = validateText(args.text, { field: '消息内容', max: 4000 })
      const hop = bumpHop(task.id)
      if (hop > MAX_HOPS) { notifyUser(`任务 #${task.id}「${task.title}」的自动消息往返过多，已暂停自动投递，请在群聊任务区处理。`, task.id); throw new Error('群内自动消息往返过多，已停止继续投递，请用户介入') }
      const group = store.getGroup(task.groupId)
      const mentionRaw = typeof args.mention === 'string' && args.mention.trim().length > 0 ? args.mention.trim().replace(/^@/, '') : ''
      if (mentionRaw.length === 0) {
        const entry = store.addEntry(task.id, 'comment', caller.id, member.name, text)
        notifyUser(`[群聊任务] ${member.name} 在任务 #${task.id}「${task.title}」中提到了你，请打开任务区查看。`, task.id)
        return { entryId: entry.id, notified: 'user' }
      }
      const members = store.listMembers(task.groupId)
      const target = members.find(item => item.name.toLowerCase() === mentionRaw.toLowerCase())
      if (!target) throw new Error(`群内没有成员「${mentionRaw}」`)
      const deliveryText = `[群聊任务] ${member.name} 在任务 #${task.id}「${task.title}」的相关消息中提到了你。请用 group_task_get 查看任务 #${task.id}。`
      const entry = store.addEntry(task.id, 'comment', caller.id, member.name, `@${target.name} ${text}`)
      const delivered = target.sessionId === caller.id ? null : await deliverToMember(target, deliveryText, { reason: 'task-message', taskId: task.id, entryId: entry.id, hop })
      return { entryId: entry.id, notified: target.name, delivered }
    },
  }

  function nextHint(kind, task) {
    if (kind === 'delivery') return `已交付，等待发布方「${task.publisherName}」及用户确认。`
    if (kind === 'rejected') return '已退回给接收方，等待其修复后重新交付。'
    if (kind === 'accepted') return '任务已完成验收。'
    if (kind === 'question') return '问题已记录，等待对方回复。'
    if (kind === 'reply') return '回复已记录。'
    return '已记录。'
  }

  /** Wake the other side of an entry, if the entry kind needs a response. Every wake carries only ids and a short instruction. */
  async function afterEntry(task, current, entry, actor) {
    const deliveries = []
    const actorId = actor.id
    const coordinator = store.coordinatorOf(task.groupId)
    const wake = async (member, text, reason) => {
      if (!member) return
      deliveries.push({ to: member.name, delivered: await deliverToMember(member, text, { reason, taskId: task.id, entryId: entry.id, hop: currentHop(task.id) }) })
    }
    if (entry.kind === 'delivery') {
      notifyUser(`${task.publisherName}：${actorName(task, actorId)} 交付了任务 #${task.id}「${task.title}」，等待你确认。`, task.id)
      if (task.publisherSessionId !== 'user' && task.publisherSessionId !== actorId) {
        const publisher = membersBySession.get(task.publisherSessionId) ?? store.memberBySession(task.publisherSessionId)
        await wake(publisher, `[群聊任务] ${actorName(task, actorId)} 已交付任务 #${task.id}「${task.title}」（第 ${current.round} 轮）。请用 group_task_get 查看最新交付并验收（accepted / rejected）；发布方确认前任务不会视为完成。`, 'delivery')
      }
    } else if (entry.kind === 'question' || entry.kind === 'reply') {
      const otherId = actorId === task.publisherSessionId ? task.assigneeSessionId : task.publisherSessionId
      const other = membersBySession.get(otherId) ?? store.memberBySession(otherId)
      const text = entry.kind === 'question'
        ? `[群聊任务] ${actorName(task, actorId)} 对任务 #${task.id}「${task.title}」提出了问题。请用 group_task_get 查看任务上下文，再用 group_task_enter 的 reply 回答；若没有现成应对办法，请用 group_task_message（不填 mention）通知用户。`
        : `[群聊任务] ${actorName(task, actorId)} 回复了任务 #${task.id}「${task.title}」。请用 group_task_get 查看上下文并继续。`
      if (other) await wake(other, text, entry.kind)
      // Feedback must reach the coordinator's own session context even when the
      // coordinator is not the counterpart of this particular exchange.
      if (coordinator && coordinator.sessionId !== actorId && coordinator.sessionId !== otherId) {
        await wake(coordinator, `[群聊任务] 任务 #${task.id}「${task.title}」有新的${entry.kind === 'question' ? '问题' : '回复'}反馈，请用 group_task_get 查看并按你的定位处理；没有既定处理办法时请通知 @用户。`, 'feedback')
      }
      notifyUser(`${actorName(task, actorId)} 在任务 #${task.id}「${task.title}」中${entry.kind === 'question' ? '提出了问题' : '作了回复'}，请打开群聊查看。`, task.id)
    } else if (entry.kind === 'rejected') {
      const assignee = membersBySession.get(task.assigneeSessionId) ?? store.memberBySession(task.assigneeSessionId)
      await wake(assignee, `[群聊任务] 发布方 ${task.publisherName} 退回了任务 #${task.id}「${task.title}」的交付。请用 group_task_get 查看退回意见，修复后重新 delivery。`, 'rejected')
      notifyUser(`任务 #${task.id}「${task.title}」已被 ${task.publisherName} 退回给 ${task.assigneeName}，等待修复后重新交付。`, task.id)
      if (coordinator && coordinator.sessionId !== actorId && coordinator.sessionId !== task.publisherSessionId) {
        await wake(coordinator, `[群聊任务] 任务 #${task.id}「${task.title}」被发布退回给接收方，请用 group_task_get 查看并跟进。`, 'rejected-feedback')
      }
    } else if (entry.kind === 'accepted') {
      notifyUser(`${task.publisherName} 已验收通过任务 #${task.id}「${task.title}」，任务完成。`, task.id)
      if (coordinator && coordinator.sessionId !== actorId && coordinator.sessionId !== task.publisherSessionId) {
        await wake(coordinator, `[群聊任务] 任务 #${task.id}「${task.title}」已由发布方验收通过，请用 group_task_get 查看并按需要向用户汇报。`, 'accepted-feedback')
      }
    }
    return deliveries
  }

  function actorName(task, sessionId) {
    if (sessionId === task.publisherSessionId) return task.publisherName
    if (sessionId === task.assigneeSessionId) return task.assigneeName
    return '成员'
  }

  function memberViewOf(member) {
    if (!member) return { cwd: null, running: false }
    const agents = ctx.get?.('agents')
    const sessions = ctx.get?.('sessions')
    const agent = agents?.get?.(member.sessionId)
    const session = sessions?.get?.(member.sessionId) ?? agent?.session
    const header = session?.header
    return {
      id: member.id, groupId: member.groupId, sessionId: member.sessionId, name: member.name, role: member.role, isCoordinator: member.isCoordinator, kind: member.kind,
      direction: member.kind === 'created' ? member.direction : '', directionSent: member.directionSent,
      cwd: header?.cwd ?? session?.cwd ?? null, running: agent?.status === 'running', createdAt: member.createdAt, updatedAt: member.updatedAt,
    }
  }

  async function taskConfirm(taskId, confirm) {
    const task = store.requireTask(validateTaskId(taskId))
    if (task.state !== 'awaiting_confirm') throw new Error('该任务已确认或已结束')
    if (!confirm) {
      const updated = store.setTaskState(task.id, 'cancelled', { closedAt: now() })
      const entry = store.addEntry(task.id, 'comment', null, '用户', '用户取消了该任务草稿，未通知接收方。')
      await afterUserDecision(task, '用户取消任务', entry, false)
      return { task: taskView(updated) }
    }
    store.setTaskState(task.id, 'open')
    const entry = store.addEntry(task.id, 'comment', null, '用户', '用户已确认分配。')
    const member = membersBySession.get(task.assigneeSessionId) ?? store.memberBySession(task.assigneeSessionId)
    let delivered = false
    if (member) {
      delivered = await deliverToMember(member, `[群聊任务] 用户已确认：任务 #${task.id}「${task.title}」分配给你（发布方：${task.publisherName}）。请调用 group_task_claim 接取任务 #${task.id}，再按说明执行。`, { reason: 'task-open', taskId: task.id, entryId: entry.id, hop: 0 })
      if (!delivered) store.addEntry(task.id, 'comment', null, '系统', '任务已发布，但接收方的会话未能唤醒，需要在它的会话窗口手动处理。')
    }
    notifyUser(`已发布任务 #${task.id}「${task.title}」给 ${task.assigneeName}。`, task.id)
    return { task: taskView(store.getTask(task.id)) }
  }

  async function afterUserDecision(task, text, entry, published) {
    if (!published && task.publisherSessionId !== 'user') {
      const publisher = membersBySession.get(task.publisherSessionId) ?? store.memberBySession(task.publisherSessionId)
      if (publisher) await deliverToMember(publisher, `[群聊任务] 用户取消了任务 #${task.id}「${task.title}」的分配，不需要再安排执行。`, { reason: 'cancel', taskId: task.id, entryId: entry.id, hop: 0 })
    }
  }

  /** User acts as the publisher on a submitted delivery. */
  async function taskReview(taskId, action, text) {
    const task = store.requireTask(validateTaskId(taskId))
    if (task.state !== 'submitted') throw new Error('只有待确认交付的任务可以通过或退回')
    const coordinator = store.coordinatorOf(task.groupId)
    if (task.publisherSessionId !== 'user') throw new Error('只有任务发布方可以确认完成或退回；当前发布方是协调员会话，请由发布方通过群聊工具验收')
    const comment = validateText(text ?? '', { field: '验收意见', max: 8000, allowEmpty: action === 'accepted' })
    const body = comment.length > 0 ? comment : '用户验收通过。'
    const kind = action === 'accepted' ? 'accepted' : 'rejected'
    const current = kind === 'accepted' ? store.setTaskState(task.id, 'done', { closedAt: now() }) : store.setTaskState(task.id, 'returned')
    const entry = store.addEntry(task.id, kind, null, '用户', body)
    const deliveries = []
    if (kind === 'accepted') {
      const publisher = membersBySession.get(task.publisherSessionId) ?? store.memberBySession(task.publisherSessionId)
      if (publisher) deliveries.push({ to: publisher.name, delivered: await deliverToMember(publisher, `[群聊任务] 用户已验收通过任务 #${task.id}「${task.title}」，任务完成，无需再跟进。`, { reason: 'user-accepted', taskId: task.id, entryId: entry.id, hop: 0 }) })
      const coordinator = store.coordinatorOf(task.groupId)
      if (coordinator && coordinator.sessionId !== publisher?.sessionId) deliveries.push({ to: coordinator.name, delivered: await deliverToMember(coordinator, `[群聊任务] 用户已验收通过任务 #${task.id}「${task.title}」。请用 group_task_get 查看并更新台账。`, { reason: 'user-accepted-feedback', taskId: task.id, entryId: entry.id, hop: 0 }) })
    } else {
      const assignee = membersBySession.get(task.assigneeSessionId) ?? store.memberBySession(task.assigneeSessionId)
      if (assignee) deliveries.push({ to: assignee.name, delivered: await deliverToMember(assignee, `[群聊任务] 用户退回了任务 #${task.id}「${task.title}」的交付。请用 group_task_get 查看验收意见，修复后重新 delivery。`, { reason: 'user-rejected', taskId: task.id, entryId: entry.id, hop: 0 }) })
    }
    return { task: taskView(store.getTask(task.id)), entry: toEntryView(entry), deliveries }
  }

  async function createMember(groupId, { name: rawName, role, isCoordinator, direction, cwd: cwdRaw }) {
    const group = store.requireGroup(groupId)
    const memberName = validateName(rawName, { field: '成员名称', max: 40, reserved: true })
    const coordinator = isCoordinator === true
    if (coordinator && store.coordinatorOf(groupId)) throw new Error('该群已有管家（协调员）')
    const controllerValue = controller()
    if (!controllerValue?.create) throw new Error('会话服务不可用')
    // Reject duplicates before creating an empty session to avoid stray sessions.
    if (store.listMembers(groupId).some(item => item.name.toLowerCase() === memberName.toLowerCase())) throw new Error(`群内已有同名成员「${memberName}」，请换一个名称`)
    const target = typeof cwdRaw === 'string' && cwdRaw.trim().length > 0 ? path.resolve(cwdRaw.trim()) : PLUGIN_DIR
    const cleanDirection = validateText(direction ?? '', { field: '定位与方向', max: 4000, allowEmpty: true })
    const created = await controllerValue.create({ cwd: target })
    let member
    try {
      member = store.addMember({ groupId, sessionId: created.sessionId, name: memberName, role, isCoordinator: coordinator, kind: 'created', direction: cleanDirection })
      refreshMembers()
    } catch (error) {
      try { await controllerValue.cancel?.({ sessionId: created.sessionId }) } catch { /* nothing to roll back */ }
      throw error
    }
    // Positioning is delivered at most once and only to newly created sessions.
    await ensureDirection(member)
    return member
  }

  /**
   * Deliver stored positioning to a newly created member once. Returns
   * 'sent' | 'already' | 'pending' (session not loaded yet, will retry) | 'failed'.
   * Pulled members are never given positioning.
   */
  const directionBusy = new Set()
  async function ensureDirection(member) {
    if (!member || member.kind !== 'created') return 'already'
    if (!member.isCoordinator && !member.direction) return 'already'
    if (member.directionSent) return 'already'
    if (directionBusy.has(member.id)) return 'pending'
    directionBusy.add(member.id)
    try {
      let agent
      try { agent = await resolveAgent(member.sessionId) } catch { return 'pending' }
      if (!agent) return 'pending'
      syncAgentTools(agent)
      if (typeof agent.inject !== 'function') return 'failed'
      const fresh = store.getMember(member.id)
      if (!fresh || fresh.directionSent) return 'already'
      const group = store.getGroup(fresh.groupId)
      const roleLine = fresh.role ? `你的角色定位是「${fresh.role}」。` : ''
      const preamble = fresh.isCoordinator
        ? `[群聊定位] 你在「${group.name}」中是协调员，群内称呼「${fresh.name}」。你的职责：接住用户的需求，先整理意图与拟分配的成员，用 group_task_create 提交待用户确认的任务草稿（确认前不得通知接收方）；确认后由你跟踪、验收（只有发布方 accepted 才完成）并把反馈向用户汇总。`
        : `[群聊定位] 你在「${group.name}」中的定位与方向：${roleLine}\n${fresh.direction}`
      agent.inject({ id: randomUUID(), role: 'user', content: [{ type: 'text', text: `${preamble}\n\n${MEMBER_POLICY}` }], source: { kind: 'user', rpcId: `group-chat:direction:${fresh.id}` } })
      store.markDirectionSent(fresh.id)
      refreshMembers()
      return 'sent'
    } catch (error) {
      warn(ctx, `新成员定位投递失败：`, errorMessage(error))
      return 'failed'
    } finally {
      directionBusy.delete(member.id)
    }
  }

  // ---- per-member tools -------------------------------------------------
  const toolDisposers = new Map()

  function disposeTools(sessionId) {
    const list = toolDisposers.get(sessionId)
    if (!list) return
    toolDisposers.delete(sessionId)
    for (const dispose of list.reverse()) {
      try { dispose() } catch { /* scope may already be disposed */ }
    }
  }

  function syncAgentTools(agent) {
    if (!agent || typeof agent.id !== 'string') return
    if (toolDisposers.has(agent.id)) return
    const member = membersBySession.get(agent.id) ?? store.memberBySession(agent.id)
    if (!member) return
    const scopedTools = agent.ctx?.tools
    if (!scopedTools?.register) return
    const disposers = []
    try {
      for (const definition of toolCache) disposers.push(scopedTools.register({ ...definition, execute: (args, exec) => definition.execute(args, { ...exec, agent: exec?.agent ?? agent }) }))
      toolDisposers.set(agent.id, disposers)
    } catch (error) {
      for (const dispose of disposers.reverse()) { try { dispose() } catch { /* ignore */ } }
      warn(ctx, `为成员 ${member.name} 注册群聊工具失败：`, errorMessage(error))
      return
    }
    // A created member whose positioning could not be delivered while its session
    // was still loading gets it as soon as the session becomes live.
    if (member.kind === 'created' && !member.directionSent && (member.isCoordinator || member.direction)) void ensureDirection(member)
  }

  const toolCache = buildTools(actions)

  function syncAllLiveAgents() {
    const agents = ctx.get?.('agents')
    if (!agents?.list) return
    for (const agent of agents.list()) syncAgentTools(agent)
  }

  ctx.on('agent/created', ({ agent }) => { syncAgentTools(agent) })
  ctx.on('agent/disposed', ({ agent }) => { toolDisposers.delete(agent?.id) })
  try { syncAllLiveAgents() } catch (error) { warn(ctx, '同步成员工具失败：', errorMessage(error)) }

  function addPulledMember(groupId, { sessionId, name, role, isCoordinator }) {
    const member = store.addMember({ groupId, sessionId, name, role, isCoordinator: isCoordinator === true, kind: 'pulled' })
    refreshMembers()
    // Tools are attached to the member's own scoped context only; no prompt or direction is written to a pulled session here.
    resolveAgent(member.sessionId).then(agent => syncAgentTools(agent)).catch(error => warn(ctx, '拉取成员的工具将在其下次唤醒时可用：', errorMessage(error)))
    return member
  }

  function removeMember(memberId) {
    const member = store.getMember(memberId)
    if (!member) throw new Error('成员不存在')
    const removed = store.removeMember(memberId)
    refreshMembers()
    disposeTools(member.sessionId)
    return removed
  }

  async function handler(req, res) {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const sub = url.pathname.slice(ROUTE_PREFIX.length).replace(/\/+$/, '') || '/state'
      const method = (req.method ?? 'GET').toUpperCase()
      const body = method === 'POST' ? await readJsonBody(req) : {}

      if (method === 'GET' && sub === '/state') {
        const groupParam = url.searchParams.get('groupId')
        if (groupParam) {
          const group = store.requireGroup(groupParam)
          const page = store.listTasks(groupParam, 20, 0)
          sendJson(res, 200, { ok: true, group, members: store.listMembers(groupParam).map(memberViewOf), tasks: { ...page, tasks: page.tasks.map(task => taskView(task)) } })
          return
        }
        // QQ-style conversation list summary: member count, coordinator and the last real chat line.
        const groups = store.listGroups().map(item => {
          const members = store.listMembers(item.id)
          const coordinator = members.find(member => member.isCoordinator)
          const lastRow = store.db.prepare("SELECT id FROM messages WHERE group_id = ? AND kind = 'message' ORDER BY id DESC LIMIT 1").get(item.id)
          const last = lastRow ? store.getMessage(lastRow.id) : null
          return {
            ...item,
            memberCount: members.length,
            coordinatorName: coordinator?.name ?? null,
            lastMessage: last ? { id: last.id, senderType: last.senderType, senderName: senderLabel(last.senderType, last.senderName), text: last.text.slice(0, 160), createdAt: last.createdAt } : null,
          }
        })
        sendJson(res, 200, { ok: true, groups })
        return
      }
      if (method === 'POST' && sub === '/group/create') { sendJson(res, 200, { ok: true, group: store.createGroup(body.name) }); return }
      if (method === 'POST' && sub === '/group/rename') { sendJson(res, 200, { ok: true, group: store.renameGroup(body.groupId, body.name) }); return }
      if (method === 'POST' && sub === '/member/add') {
        const member = addPulledMember(body.groupId, { sessionId: body.sessionId, name: body.name, role: body.role, isCoordinator: body.isCoordinator === true })
        sendJson(res, 200, { ok: true, member: memberViewOf(member) }); return
      }
      if (method === 'POST' && sub === '/member/create') {
        const member = await createMember(body.groupId, { name: body.name, role: body.role, isCoordinator: body.isCoordinator === true, direction: body.direction, cwd: body.cwd })
        sendJson(res, 200, { ok: true, member: memberViewOf(store.getMember(member.id)) }); return
      }
      if (method === 'POST' && sub === '/member/update') {
        const current = store.getMember(body.memberId)
        if (!current) throw new Error('成员不存在')
        if (body.isCoordinator !== undefined && current.kind !== 'created' && body.isCoordinator !== current.isCoordinator) {
          throw new Error('拉取的已有会话只用于路由，不能改变它的管家身份')
        }
        // Renaming or editing stored positioning never re-injects: stored text is the single source delivered at creation.
        const member = store.updateMember(body.memberId, { name: body.name, role: body.role, isCoordinator: body.isCoordinator, direction: body.direction })
        refreshMembers()
        sendJson(res, 200, { ok: true, member: memberViewOf(member) }); return
      }
      if (method === 'POST' && sub === '/member/remove') { const member = removeMember(body.memberId); sendJson(res, 200, { ok: true, member }); return }

      if (method === 'POST' && sub === '/message/send') {
        const group = store.requireGroup(body.groupId)
        const text = validateText(body.text, { field: '消息内容', max: 4000 })
        const members = store.listMembers(group.id)
        const route = routeUserMessage(text, members)
        const { mentionsUser } = parseMentions(text, members)
        const message = store.insertMessage({ groupId: group.id, senderType: 'user', senderName: '用户', text, mentions: route.targets, mentionsUser, kind: 'message', hop: 0 })
        const deliveries = []
        if (route.via === 'none') deliveries.push({ to: null, delivered: false, error: '这个群还没有协调员，也没有被 @ 的成员' })
        for (const memberId of route.targets) {
          const target = members.find(item => item.id === memberId)
          const clean = stripMentions(text, members) || text
          const headerText = route.via === 'mention'
            ? `[群聊 ${group.name}] 用户在群里 @你：\n${clean}`
            : `[群聊 ${group.name}] 用户发来一条没有指定接收人的消息，你是协调员，请接手：\n${clean}`
          const delivered = await deliverToMember(target, `${headerText}\n（消息 #${message.id}。用群聊工具处理；要分配任务请用 group_task_create 让用户确认，不要直接唤醒接收方。）`, { reason: 'user', hop: 0 })
          deliveries.push({ to: target.name, delivered })
          if (!delivered) notifyUser(`${group.name}：未能唤醒 ${target.name}，消息未送达。`, undefined)
        }
        sendJson(res, 200, { ok: true, message: store.getMessage(message.id), deliveries }); return
      }
      if (method === 'GET' && sub === '/messages') {
        const groupId = url.searchParams.get('groupId')
        store.requireGroup(groupId)
        const afterParam = url.searchParams.get('after')
        const after = afterParam === null ? null : Number(afterParam)
        if (after !== null && Number.isFinite(after)) {
          const rows = store.db.prepare("SELECT * FROM messages WHERE group_id = ? AND kind = 'message' AND id > ? ORDER BY id ASC LIMIT 200").all(groupId, after)
          sendJson(res, 200, { ok: true, messages: rows.map(row => store.getMessage(row.id)) }); return
        }
        sendJson(res, 200, { ok: true, messages: store.listMessages(groupId).filter(message => message.kind === 'message') }); return
      }
      if (method === 'GET' && sub === '/notifications') {
        const afterParam = url.searchParams.get('after')
        const after = afterParam === null ? null : Number(afterParam)
        const latest = store.lastNoticeId()
        if (after === null || !Number.isFinite(after)) { sendJson(res, 200, { ok: true, items: [], cursor: latest }); return }
        sendJson(res, 200, { ok: true, ...store.noticesAfter(after), cursor: latest }); return
      }
      if (method === 'GET' && sub === '/task') {
        const task = store.requireTask(validateTaskId(url.searchParams.get('taskId')))
        const limit = Number(url.searchParams.get('limit') ?? 50)
        const beforeParam = url.searchParams.get('before')
        const before = beforeParam === null || beforeParam === '' ? null : Number(beforeParam)
        const page = Number.isFinite(limit) ? store.listEntriesPage(task.id, limit, before) : { entries: store.listEntries(task.id).map(toEntryView), hasMore: false }
        const all = store.listEntries(task.id).map(toEntryView)
        sendJson(res, 200, { ok: true, task: taskView(task, true), entries: page.entries, hasMore: page.hasMore, nextBeforeId: page.nextBeforeId, total: all.length }); return
      }
      if (method === 'GET' && sub === '/tasks') {
        const groupId = url.searchParams.get('groupId')
        const limit = Number(url.searchParams.get('limit') ?? 20) === 10 ? 10 : 20
        const offset = Math.max(0, Number(url.searchParams.get('offset') ?? 0) || 0)
        const state = url.searchParams.get('state') || null
        const mine = url.searchParams.get('mine') === '1' || url.searchParams.get('mine') === 'true'
        store.requireGroup(groupId)
        const clauses = ['group_id = ?']
        const params = [groupId]
        if (state && TASK_STATES.includes(state)) { clauses.push('state = ?'); params.push(state) }
        if (mine) clauses.push("state IN ('awaiting_confirm','submitted')")
        const where = clauses.join(' AND ')
        const total = Number(store.db.prepare(`SELECT COUNT(*) AS n FROM tasks WHERE ${where}`).get(...params).n)
        const rows = store.db.prepare(`SELECT * FROM tasks WHERE ${where} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset)
        sendJson(res, 200, { ok: true, total, offset, limit, hasMore: offset + rows.length < total, tasks: rows.map(row => taskView(mapTask(row))), myRole: 'user' }); return
      }
      if (method === 'POST' && sub === '/task/confirm') { sendJson(res, 200, { ok: true, ...(await taskConfirm(body.taskId, body.confirm !== false)) }); return }
      if (method === 'POST' && sub === '/task/review') { sendJson(res, 200, { ok: true, ...(await taskReview(body.taskId, body.action === 'rejected' ? 'rejected' : 'accepted', body.text)) }); return }
      if (method === 'POST' && sub === '/task/comment') {
        const task = store.requireTask(validateTaskId(body.taskId))
        const text = validateText(body.text, { field: '评论内容', max: 4000 })
        const entry = store.addEntry(task.id, 'comment', null, '用户', text)
        const deliveries = []
        for (const sessionId of new Set([task.assigneeSessionId, task.publisherSessionId])) {
          const member = membersBySession.get(sessionId) ?? store.memberBySession(sessionId)
          if (!member) continue
          const delivered = await deliverToMember(member, `[群聊任务] 用户评论了任务 #${task.id}「${task.title}」。请用 group_task_get 查看详情。`, { reason: 'comment', taskId: task.id, entryId: entry.id, hop: 0 })
          deliveries.push({ to: member.name, delivered })
        }
        sendJson(res, 200, { ok: true, entry: toEntryView(entry), deliveries }); return
      }
      if (method === 'POST' && sub === '/task/cancel') {
        const task = store.requireTask(validateTaskId(body.taskId))
        if (TASK_END_STATES.has(task.state)) throw new Error('任务已经结束')
        const updated = store.setTaskState(task.id, 'cancelled', { closedAt: now() })
        const entry = store.addEntry(task.id, 'comment', null, '用户', '用户取消了该任务。')
        const assignee = membersBySession.get(task.assigneeSessionId) ?? store.memberBySession(task.assigneeSessionId)
        const delivered = assignee ? await deliverToMember(assignee, `[群聊任务] 用户取消了任务 #${task.id}「${task.title}」，不需要继续执行。`, { reason: 'cancel', taskId: task.id, entryId: entry.id, hop: 0 }) : false
        sendJson(res, 200, { ok: true, task: taskView(updated), deliveries: [{ to: assignee?.name, delivered }] }); return
      }
      if (method === 'GET' && sub === '/sessions') {
        const value = await controller().list({}, AbortSignal.timeout(20000))
        const deleted = deletedSessionIds()
        const items = selectPullableSessions(value.items, deleted).map(item => {
          const bound = membersBySession.get(item.sessionId)
          const title = typeof item.projections?.values?.title === 'string' && item.projections.values.title.trim().length > 0
            ? item.projections.values.title.trim()
            : null
          return { id: item.sessionId, title, displayTitle: sessionDisplayTitle(item), cwd: item.cwd ?? null, updatedAt: item.updatedAt, boundGroupId: bound?.groupId ?? null, boundName: bound?.name ?? null }
        })
        sendJson(res, 200, { ok: true, sessions: items }); return
      }
      sendJson(res, 404, { ok: false, error: '未知接口' })
    } catch (error) {
      warn(ctx, errorMessage(error))
      sendJson(res, 400, { ok: false, error: errorMessage(error) })
    }
  }

  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler }))
  ctx.effect(() => () => {
    for (const sessionId of [...toolDisposers.keys()]) disposeTools(sessionId)
    try { store.close() } catch { /* already closed */ }
  })

  return { actions, store, __testing: { syncAgentTools, disposeTools, deliverToMember, ensureDirection } }
}

export const __testing = { normalizeConfig, buildTools, toRawParameters, toLosslessJson, MEMBER_POLICY, validateTaskId, MAX_HOPS, deletedSessionIds, selectPullableSessions, sessionDisplayTitle }
