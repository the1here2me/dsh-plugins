import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

/** Legacy fixed roles, kept only to migrate databases created before free-text role titles. */
export const LEGACY_ROLE_TITLES = { coordinator: '协调员', executor: '执行者', tester: '测试', member: '普通成员' }
export const KINDS = ['pulled', 'created']
export const TASK_STATES = ['awaiting_confirm', 'open', 'in_progress', 'submitted', 'returned', 'done', 'cancelled']
export const ENTRY_KINDS = ['claim', 'progress', 'question', 'reply', 'delivery', 'accepted', 'rejected', 'comment']
export const RESERVED_USER_NAMES = ['用户', 'user', '群主']

export function now() {
  return Date.now()
}

export function validateName(raw, { field = '名称', max = 80, reserved = false } = {}) {
  if (typeof raw !== 'string') throw new Error(`${field}必须是文本`)
  const value = raw.trim().replace(/\s+/g, ' ')
  if (value.length === 0) throw new Error(`${field}不能为空`)
  if (value.length > max) throw new Error(`${field}过长（最多 ${max} 个字符）`)
  if (/[@\u0000-\u001f]/.test(value)) throw new Error(`${field}不能包含 @ 或控制字符`)
  if (value === '.' || value === '..') throw new Error(`${field}无效`)
  if (reserved) {
    const lower = value.toLowerCase()
    if (RESERVED_USER_NAMES.some(item => item.toLowerCase() === lower)) throw new Error(`「${value}」是保留称呼，请换一个名称`)
  }
  return value
}

export function validateText(raw, { field = '内容', max = 16000, allowEmpty = false } = {}) {
  if (typeof raw !== 'string') throw new Error(`${field}必须是文本`)
  const value = raw.trim()
  if (!allowEmpty && value.length === 0) throw new Error(`${field}不能为空`)
  if (value.length > max) throw new Error(`${field}过长（最多 ${max} 个字符）`)
  return value
}

/** Free-text role title such as 前端工程师; empty means the member has no stated role. */
export function validateRoleTitle(raw, { field = '角色定位', max = 60, allowEmpty = true } = {}) {
  const value = validateText(raw ?? '', { field, max, allowEmpty: true })
  if (value.length === 0) {
    if (!allowEmpty) throw new Error(`${field}不能为空`)
    return ''
  }
  return validateName(value, { field, max })
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  is_coordinator INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL CHECK (kind IN ('pulled','created')),
  direction TEXT NOT NULL DEFAULT '',
  direction_sent INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS members_group_name ON members(group_id, name COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('user','member','system')),
  sender_member_id TEXT,
  sender_session_id TEXT,
  sender_name TEXT NOT NULL,
  text TEXT NOT NULL,
  mentions_json TEXT NOT NULL DEFAULT '[]',
  mentions_user INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'message',
  task_id TEXT,
  entry_id INTEGER,
  hop INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_group_id ON messages(group_id, id);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  brief TEXT NOT NULL,
  publisher_session_id TEXT NOT NULL,
  publisher_name TEXT NOT NULL,
  assignee_session_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('awaiting_confirm','open','in_progress','submitted','returned','done','cancelled')),
  round INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  accepted_at INTEGER,
  submitted_at INTEGER,
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS tasks_group_updated ON tasks(group_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS task_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('claim','progress','question','reply','delivery','accepted','rejected','comment')),
  author_session_id TEXT,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS task_entries_task_id ON task_entries(task_id, id);
CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  task_id TEXT,
  created_at INTEGER NOT NULL
);
`

function mapGroup(row) {
  if (!row) return undefined
  return { id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at }
}

function mapMember(row) {
  if (!row) return undefined
  return {
    id: row.id, groupId: row.group_id, sessionId: row.session_id, name: row.name,
    role: row.role ?? '', isCoordinator: row.is_coordinator === 1, kind: row.kind,
    direction: row.direction, directionSent: row.direction_sent === 1,
    createdAt: row.created_at, updatedAt: row.updated_at,
  }
}

function mapMessage(row) {
  if (!row) return undefined
  let mentions = []
  try { mentions = JSON.parse(row.mentions_json) } catch { mentions = [] }
  return {
    id: row.id, groupId: row.group_id, senderType: row.sender_type, senderMemberId: row.sender_member_id,
    senderSessionId: row.sender_session_id, senderName: row.sender_name, text: row.text,
    mentions: Array.isArray(mentions) ? mentions : [], mentionsUser: row.mentions_user === 1,
    kind: row.kind, taskId: row.task_id, entryId: row.entry_id, hop: row.hop, createdAt: row.created_at,
  }
}

export function mapTask(row) {
  if (!row) return undefined
  return {
    id: row.id, groupId: row.group_id, title: row.title, brief: row.brief,
    publisherSessionId: row.publisher_session_id, publisherName: row.publisher_name,
    assigneeSessionId: row.assignee_session_id, assigneeName: row.assignee_name,
    state: row.state, round: row.round, createdAt: row.created_at, updatedAt: row.updated_at,
    acceptedAt: row.accepted_at, submittedAt: row.submitted_at, closedAt: row.closed_at,
  }
}

function mapEntry(row) {
  if (!row) return undefined
  return {
    id: row.id, taskId: row.task_id, kind: row.kind, authorSessionId: row.author_session_id,
    authorName: row.author_name, body: row.body, createdAt: row.created_at,
  }
}

/** SQLite task board owned by this plugin. All methods are synchronous. */
export class GroupStore {
  constructor(file) {
    this.file = file
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
    this.db = new DatabaseSync(file)
    this.db.exec('PRAGMA foreign_keys = ON')
    try { this.db.exec('PRAGMA journal_mode = WAL') } catch { /* in-memory databases ignore WAL */ }
    this.db.exec('PRAGMA busy_timeout = 3000')
    this.db.exec(SCHEMA)
    this.#migrate()
  }

  /** One-time upgrade of databases created with the legacy fixed role enum. */
  #migrate() {
    const version = Number(this.db.prepare('PRAGMA user_version').get().user_version ?? 0)
    if (version >= 1) {
      this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS members_one_coordinator ON members(group_id) WHERE is_coordinator = 1')
      this.db.exec('PRAGMA user_version = 1')
      return
    }
    const columns = this.db.prepare('PRAGMA table_info(members)').all().map(column => column.name)
    if (!columns.includes('is_coordinator')) {
      // The old table enforced a CHECK on the four fixed roles, so SQLite needs a rebuild.
      this.db.exec('PRAGMA foreign_keys = OFF')
      try {
        this.db.exec('BEGIN')
        this.db.exec(`CREATE TABLE members_v1 (
          id TEXT PRIMARY KEY,
          group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
          session_id TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT '',
          is_coordinator INTEGER NOT NULL DEFAULT 0,
          kind TEXT NOT NULL CHECK (kind IN ('pulled','created')),
          direction TEXT NOT NULL DEFAULT '',
          direction_sent INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )`)
        const legacy = this.db.prepare('SELECT * FROM members').all()
        const insert = this.db.prepare(`INSERT INTO members_v1
          (id, group_id, session_id, name, role, is_coordinator, kind, direction, direction_sent, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        for (const row of legacy) {
          const legacyRole = String(row.role ?? '')
          insert.run(
            row.id, row.group_id, row.session_id, row.name,
            LEGACY_ROLE_TITLES[legacyRole] ?? legacyRole,
            legacyRole === 'coordinator' ? 1 : 0,
            row.kind, row.direction ?? '', row.direction_sent ?? 0, row.created_at, row.updated_at,
          )
        }
        this.db.exec('DROP TABLE members')
        this.db.exec('ALTER TABLE members_v1 RENAME TO members')
        this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS members_group_name ON members(group_id, name COLLATE NOCASE)')
        this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS members_one_coordinator ON members(group_id) WHERE is_coordinator = 1')
        this.db.exec('PRAGMA user_version = 1')
        this.db.exec('COMMIT')
      } catch (error) {
        try { this.db.exec('ROLLBACK') } catch { /* nothing to roll back */ }
        throw error
      } finally {
        this.db.exec('PRAGMA foreign_keys = ON')
      }
      return
    }
    this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS members_one_coordinator ON members(group_id) WHERE is_coordinator = 1')
    this.db.exec('PRAGMA user_version = 1')
  }

  close() {
    try { this.db.close() } catch { /* already closed */ }
  }

  createGroup(rawName) {
    const name = validateName(rawName, { field: '群名称', max: 60 })
    const id = `g-${randomUUID()}`
    const at = now()
    this.db.prepare('INSERT INTO groups (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, name, at, at)
    return mapGroup(this.db.prepare('SELECT * FROM groups WHERE id = ?').get(id))
  }

  renameGroup(id, rawName) {
    const name = validateName(rawName, { field: '群名称', max: 60 })
    this.requireGroup(id)
    this.db.prepare('UPDATE groups SET name = ?, updated_at = ? WHERE id = ?').run(name, now(), id)
    return this.getGroup(id)
  }

  getGroup(id) {
    return mapGroup(this.db.prepare('SELECT * FROM groups WHERE id = ?').get(id))
  }

  requireGroup(id) {
    const group = this.getGroup(id)
    if (!group) throw new Error('群聊不存在')
    return group
  }

  listGroups() {
    return this.db.prepare('SELECT * FROM groups ORDER BY created_at ASC').all().map(mapGroup)
  }

  addMember({ groupId, sessionId, name, role = '', isCoordinator = false, kind = 'pulled', direction = '' }) {
    this.requireGroup(groupId)
    if (typeof sessionId !== 'string' || sessionId.trim().length === 0) throw new Error('缺少会话 ID')
    if (!KINDS.includes(kind)) throw new Error('成员类型无效')
    const cleanRole = validateRoleTitle(role)
    const cleanName = validateName(name, { field: '成员名称', max: 40, reserved: true })
    const existing = this.memberBySession(sessionId)
    if (existing) {
      const owner = this.getGroup(existing.groupId)
      throw new Error(`该会话已经加入群聊「${owner?.name ?? existing.groupId}」，一个会话只能加入一个群聊`)
    }
    const duplicate = this.db.prepare('SELECT id FROM members WHERE group_id = ? AND name = ? COLLATE NOCASE').get(groupId, cleanName)
    if (duplicate) throw new Error(`群内已有同名成员「${cleanName}」，请换一个名称`)
    const coordinator = isCoordinator === true
    if (coordinator && this.coordinatorOf(groupId)) throw new Error('该群已有管家（协调员）')
    const cleanDirection = kind === 'created' ? validateText(direction, { field: '定位与方向', max: 4000, allowEmpty: true }) : ''
    const id = `m-${randomUUID()}`
    const at = now()
    this.db.prepare(`INSERT INTO members (id, group_id, session_id, name, role, is_coordinator, kind, direction, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, groupId, sessionId, cleanName, cleanRole, coordinator ? 1 : 0, kind, cleanDirection, at, at)
    return this.getMember(id)
  }

  getMember(id) {
    return mapMember(this.db.prepare('SELECT * FROM members WHERE id = ?').get(id))
  }

  memberBySession(sessionId) {
    return mapMember(this.db.prepare('SELECT * FROM members WHERE session_id = ?').get(sessionId))
  }

  coordinatorOf(groupId) {
    return mapMember(this.db.prepare('SELECT * FROM members WHERE group_id = ? AND is_coordinator = 1 LIMIT 1').get(groupId))
  }

  listMembers(groupId) {
    return this.db.prepare('SELECT * FROM members WHERE group_id = ? ORDER BY created_at ASC').all(groupId).map(mapMember)
  }

  allMembers() {
    return this.db.prepare('SELECT * FROM members ORDER BY created_at ASC').all().map(mapMember)
  }

  updateMember(id, patch) {
    const member = this.getMember(id)
    if (!member) throw new Error('成员不存在')
    let name = member.name
    let role = member.role
    let isCoordinator = member.isCoordinator
    let direction = member.direction
    if (patch.name !== undefined) name = validateName(patch.name, { field: '成员名称', max: 40, reserved: true })
    if (patch.role !== undefined) {
      role = validateRoleTitle(patch.role)
    }
    if (patch.isCoordinator !== undefined) {
      const next = patch.isCoordinator === true
      if (next && !isCoordinator) {
        const current = this.coordinatorOf(member.groupId)
        if (current && current.id !== member.id) throw new Error('该群已有管家（协调员）')
      }
      isCoordinator = next
    }
    if (patch.direction !== undefined) {
      if (member.kind !== 'created') throw new Error('拉取的已有会话不注入定位或方向')
      direction = validateText(patch.direction, { field: '定位与方向', max: 4000, allowEmpty: true })
    }
    if (name.toLowerCase() !== member.name.toLowerCase()) {
      const duplicate = this.db.prepare('SELECT id FROM members WHERE group_id = ? AND name = ? COLLATE NOCASE AND id <> ?').get(member.groupId, name, id)
      if (duplicate) throw new Error(`群内已有同名成员「${name}」，请换一个名称`)
    }
    this.db.prepare('UPDATE members SET name = ?, role = ?, is_coordinator = ?, direction = ?, updated_at = ? WHERE id = ?').run(name, role, isCoordinator ? 1 : 0, direction, now(), id)
    return this.getMember(id)
  }

  markDirectionSent(id) {
    this.db.prepare('UPDATE members SET direction_sent = 1, updated_at = ? WHERE id = ?').run(now(), id)
  }

  clearDirectionSent(id) {
    this.db.prepare('UPDATE members SET direction_sent = 0, updated_at = ? WHERE id = ?').run(now(), id)
  }

  removeMember(id) {
    const member = this.getMember(id)
    if (!member) throw new Error('成员不存在')
    if (member.isCoordinator) throw new Error('管家（协调员）不能移出群聊，请先把管家身份转给其他成员')
    const active = this.db.prepare(`SELECT id FROM tasks WHERE assignee_session_id = ? AND state IN ('awaiting_confirm','open','in_progress','submitted','returned') LIMIT 1`).get(member.sessionId)
    if (active) throw new Error(`该成员还有未结束的任务 #${active.id}，请先处理任务再移出`)
    this.db.prepare('DELETE FROM members WHERE id = ?').run(id)
    return member
  }

  insertMessage({ groupId, senderType, senderMemberId = null, senderSessionId = null, senderName, text, mentions = [], mentionsUser = false, kind = 'message', taskId = null, entryId = null, hop = 0 }) {
    const at = now()
    const result = this.db.prepare(`INSERT INTO messages
      (group_id, sender_type, sender_member_id, sender_session_id, sender_name, text, mentions_json, mentions_user, kind, task_id, entry_id, hop, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      groupId, senderType, senderMemberId, senderSessionId, senderName, text, JSON.stringify(mentions), mentionsUser ? 1 : 0, kind, taskId, entryId, hop, at)
    return this.getMessage(Number(result.lastInsertRowid))
  }

  getMessage(id) {
    return mapMessage(this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id))
  }

  listMessages(groupId, limit = 300) {
    const rows = this.db.prepare('SELECT * FROM (SELECT * FROM messages WHERE group_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id ASC').all(groupId, limit)
    return rows.map(mapMessage)
  }

  lastMessageId() {
    const row = this.db.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM messages').get()
    return Number(row.id)
  }

  addNotice(text, taskId = null) {
    const result = this.db.prepare('INSERT INTO user_notices (text, task_id, created_at) VALUES (?, ?, ?)').run(text, taskId, now())
    return { id: Number(result.lastInsertRowid), text, taskId, createdAt: now() }
  }

  lastNoticeId() {
    const row = this.db.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM user_notices').get()
    return Number(row.id)
  }

  noticesAfter(afterId) {
    const rows = this.db.prepare('SELECT * FROM user_notices WHERE id > ? ORDER BY id ASC LIMIT 30').all(afterId)
    const items = rows.map(row => ({ id: row.id, text: row.text, taskId: row.task_id ?? undefined, createdAt: row.created_at }))
    return { items, cursor: items.length > 0 ? items.at(-1).id : Math.max(Number(afterId) || 0, this.lastNoticeId()), hasMore: rows.length === 30 }
  }

  /** Atomically bump one persistent counter; used for delivery/relay fuses that survive restarts. */
  bumpCounter(name) {
    const row = this.db.prepare(`INSERT INTO counters (name, value) VALUES (?, 1)
      ON CONFLICT(name) DO UPDATE SET value = value + 1 RETURNING value`).get(name)
    return Number(row.value)
  }

  resetCounter(name) {
    this.db.prepare('DELETE FROM counters WHERE name = ?').run(name)
  }

  getCounter(name) {
    const row = this.db.prepare('SELECT value FROM counters WHERE name = ?').get(name)
    return row ? Number(row.value) : 0
  }

  nextTaskId() {
    const row = this.db.prepare(`INSERT INTO counters (name, value) VALUES ('task', 1)
      ON CONFLICT(name) DO UPDATE SET value = value + 1 RETURNING value`).get()
    return String(row.value).padStart(4, '0')
  }

  createTaskDraft({ groupId, title, brief, publisherSessionId, publisherName, assigneeSessionId, assigneeName }) {
    this.requireGroup(groupId)
    const cleanTitle = validateText(title, { field: '任务标题', max: 160 })
    const cleanBrief = validateText(brief, { field: '任务说明', max: 30000 })
    const id = this.nextTaskId()
    const at = now()
    this.db.prepare(`INSERT INTO tasks (id, group_id, title, brief, publisher_session_id, publisher_name, assignee_session_id, assignee_name, state, round, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_confirm', 0, ?, ?)`).run(id, groupId, cleanTitle, cleanBrief, publisherSessionId, publisherName, assigneeSessionId, assigneeName, at, at)
    return this.getTask(id)
  }

  getTask(id) {
    return mapTask(this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id))
  }

  requireTask(id) {
    const task = this.getTask(id)
    if (!task) throw new Error(`任务 #${id} 不存在`)
    return task
  }

  listTasks(groupId, limit = 20, offset = 0, state = null) {
    this.requireGroup(groupId)
    const safeLimit = limit === 10 ? 10 : 20
    const safeOffset = Math.max(0, Number.isInteger(offset) ? offset : 0)
    const where = 'group_id = ?' + (typeof state === 'string' && state.length > 0 ? ' AND state = ?' : '')
    const params = typeof state === 'string' && state.length > 0 ? [groupId, state] : [groupId]
    const total = Number(this.db.prepare(`SELECT COUNT(*) AS n FROM tasks WHERE ${where}`).get(...params).n)
    const rows = this.db.prepare(`SELECT * FROM tasks WHERE ${where} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`).all(...params, safeLimit, safeOffset)
    return { tasks: rows.map(mapTask), total, offset: safeOffset, limit: safeLimit, hasMore: safeOffset + rows.length < total }
  }

  listEntriesPage(taskId, limit = 20, beforeId = null) {
    const safeLimit = Math.min(50, Math.max(1, Number.isInteger(limit) ? limit : 20))
    const rows = beforeId === null
      ? this.db.prepare('SELECT * FROM task_entries WHERE task_id = ? ORDER BY id DESC LIMIT ?').all(taskId, safeLimit + 1)
      : this.db.prepare('SELECT * FROM task_entries WHERE task_id = ? AND id < ? ORDER BY id DESC LIMIT ?').all(taskId, beforeId, safeLimit + 1)
    const hasMore = rows.length > safeLimit
    const page = rows.slice(0, safeLimit).reverse().map(mapEntry)
    return { entries: page, hasMore, nextBeforeId: hasMore ? page[0]?.id : undefined }
  }

  setTaskState(id, nextState, patch = {}) {
    const task = this.requireTask(id)
    if (!TASK_STATES.includes(nextState)) throw new Error('任务状态无效')
    const fields = { updated_at: patch.updatedAt ?? now() }
    if (patch.acceptedAt !== undefined) fields.accepted_at = patch.acceptedAt
    if (patch.submittedAt !== undefined) fields.submitted_at = patch.submittedAt
    if (patch.closedAt !== undefined) fields.closed_at = patch.closedAt
    if (patch.round !== undefined) fields.round = patch.round
    const assignments = Object.keys(fields).map(key => `${key} = ?`).join(', ')
    this.db.prepare(`UPDATE tasks SET state = ?, ${assignments} WHERE id = ?`).run(nextState, ...Object.values(fields), id)
    return this.getTask(id)
  }

  addEntry(taskId, kind, authorSessionId, authorName, body) {
    this.requireTask(taskId)
    if (!ENTRY_KINDS.includes(kind)) throw new Error('记录类型无效')
    const cleanBody = validateText(body, { field: '记录内容', max: 30000 })
    const at = now()
    const result = this.db.prepare('INSERT INTO task_entries (task_id, kind, author_session_id, author_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(taskId, kind, authorSessionId, authorName, cleanBody, at)
    this.db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(at, taskId)
    return this.getEntry(Number(result.lastInsertRowid))
  }

  getEntry(id) {
    return mapEntry(this.db.prepare('SELECT * FROM task_entries WHERE id = ?').get(id))
  }

  listEntries(taskId) {
    return this.db.prepare('SELECT * FROM task_entries WHERE task_id = ? ORDER BY id ASC').all(taskId).map(mapEntry)
  }
}
