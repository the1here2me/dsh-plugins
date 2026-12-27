/**
 * dsh-workspace-tree — Host half.
 *
 * Reuses DSH's durable workspace registry for folder-bound projects and its
 * Session controller/persistence for conversations. Adds a small authenticated
 * Host API for directory listings, folder operations, session creation under
 * a chosen folder, and explicit deletion of idle persisted sessions.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { missingDirectories, planHomeRelocations, planRootRelocation, planSessionRelocation, sessionsBoundToWorkspace } from './relocate.js'
import { normalizeDirectoryState, recordSessionDirectories, remapSessionDirectories } from './session-directories.js'

export const name = 'workspace-tree'
export const inject = ['webServer']
export const ROUTE_PREFIX = '/__dsh-workspace-tree'
const MAX_BODY_BYTES = 1024 * 1024
const SERVICE_TIMEOUT_MS = 20000
const PRIVATE_STATE_DIR = 'workspace-tree'
const HIDDEN_WORKSPACES_FILE = 'hidden-workspaces.json'
const DELETED_SESSIONS_FILE = 'deleted-sessions.json'
const PENDING_WORKSPACES_FILE = 'pending-workspaces.json'
const WORKSPACES_FILE = 'workspaces.json'
const PENDING_RELOCATIONS_FILE = 'pending-relocations.json'
const TABS_STATE_FILE = 'tabs-state.json'
const SESSION_DIRECTORIES_FILE = 'session-directories.json'
const DEFAULT_WORKSPACE_TITLE = '默认工作区'

export function resolveHome(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  return path.resolve(configured.length > 0 ? configured : path.join(os.homedir(), '.dsh'))
}

/** Case-insensitive normalized path used only for Windows-style containment checks. */
export function normalizeForCompare(value) {
  return path.resolve(value).replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
}

/** True when candidate is the root itself or lies below it (lexical containment). */
export function isInsideRoot(root, candidate) {
  const r = normalizeForCompare(root)
  const c = normalizeForCompare(candidate)
  return c === r || c.startsWith(r + '\\')
}

/** Return the longest registered project root containing candidate, or undefined. */
export function owningProject(projects, candidate) {
  let best
  for (const project of projects) {
    if (!isInsideRoot(project.path, candidate)) continue
    if (best === undefined || normalizeForCompare(project.path).length > normalizeForCompare(best.path).length) best = project
  }
  return best
}

function signalTimeout() {
  return AbortSignal.timeout(SERVICE_TIMEOUT_MS)
}

function requireService(ctx, key) {
  const service = ctx.get?.(key) ?? ctx[key]
  if (service === undefined || service === null) throw new Error(`Host 服务不可用：${key}`)
  return service
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

// @dxy修改 2026-12-27: DSH 0.4 workspaces own an environment; read its main directory, with 0.3 path fallback
function workspaceDirectoryOf(registry, workspace) {
  if (workspace === null || typeof workspace !== 'object') return undefined
  const environments = registry?.environments
  if (typeof environments?.mainDirectory === 'function' && typeof workspace.defaultEnvironmentId === 'string') {
    try {
      const directory = environments.mainDirectory(workspace.defaultEnvironmentId)
      if (typeof directory === 'string' && directory.length > 0) return directory
    } catch {
      // Fall through to the legacy shape for older workspace registries.
    }
  }
  return typeof workspace.path === 'string' && workspace.path.length > 0 ? workspace.path : undefined
}

/**
 * DSH's workspace registry only accepts a session whose cwd equals the
 * workspace path. To open a folder-bound session the built-in conversation UI
 * needs a real workspace registration for that exact folder. Those internal
 * per-folder registrations are hidden from the project list by this id set.
 */
function privateStateFile(name) {
  return path.join(resolveHome(), PRIVATE_STATE_DIR, name)
}

function readIdSet(name) {
  try {
    const value = JSON.parse(fs.readFileSync(privateStateFile(name), 'utf8'))
    return new Set(Array.isArray(value) ? value.filter(item => typeof item === 'string') : [])
  } catch {
    return new Set()
  }
}

function writeIdSet(name, ids) {
  const file = privateStateFile(name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify([...ids].sort(), null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
}

function sanitizeTabIds(value) {
  if (!Array.isArray(value)) return []
  const ids = []
  const seen = new Set()
  for (const id of value) {
    if (typeof id !== 'string' || id.length === 0 || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

/** Durable tab strip state: closed-all intent, open-tab order and minimized ids. */
export function readTabsState() {
  try {
    const raw = JSON.parse(fs.readFileSync(privateStateFile(TABS_STATE_FILE), 'utf8'))
    return {
      closedAll: raw?.closedAll === true,
      order: sanitizeTabIds(raw?.order),
      minimized: sanitizeTabIds(raw?.minimized),
    }
  } catch {
    return { closedAll: false, order: [], minimized: [] }
  }
}

export function writeTabsState(patch = {}) {
  const previous = readTabsState()
  const next = {
    closedAll: typeof patch.closedAll === 'boolean' ? patch.closedAll : previous.closedAll,
    order: Array.isArray(patch.order) ? sanitizeTabIds(patch.order) : previous.order,
    minimized: Array.isArray(patch.minimized) ? sanitizeTabIds(patch.minimized) : previous.minimized,
  }
  const file = privateStateFile(TABS_STATE_FILE)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(next) + '\n', 'utf8')
  fs.renameSync(temp, file)
  return next
}

export function readTabsClosedAll() {
  return readTabsState().closedAll
}

export function writeTabsClosedAll(closed) {
  return writeTabsState({ closedAll: closed === true })
}

function readHiddenWorkspaceIds() {
  return readIdSet(HIDDEN_WORKSPACES_FILE)
}

function writeHiddenWorkspaceIds(ids) {
  writeIdSet(HIDDEN_WORKSPACES_FILE, ids)
}

function readDeletedSessionIds() {
  return readIdSet(DELETED_SESSIONS_FILE)
}

function writeDeletedSessionIds(ids) {
  writeIdSet(DELETED_SESSIONS_FILE, ids)
}

/** Remove only the matching DSH projection-cache file; never accept a path or traversal id. */
export function removeSessionProjectionCache(sessionId) {
  if (typeof sessionId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(sessionId)) return false
  const file = path.join(resolveHome(), 'storages', 'session_projcache', 'sessions', `${sessionId}.json`)
  try {
    if (!fs.lstatSync(file).isFile()) return false
    fs.unlinkSync(file)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    return false
  }
}

/** Named workspaces whose folder binding has not been chosen yet. */
export function readPendingWorkspaces() {
  try {
    const value = JSON.parse(fs.readFileSync(privateStateFile(PENDING_WORKSPACES_FILE), 'utf8'))
    if (!Array.isArray(value)) return []
    return value.filter(item => item !== null && typeof item === 'object'
      && typeof item.id === 'string' && item.id.startsWith('pending-')
      && typeof item.title === 'string'
      && typeof item.createdAt === 'string')
      .map(item => ({ id: item.id, title: item.title, createdAt: item.createdAt }))
  } catch {
    return []
  }
}

function writePendingWorkspaces(list) {
  const file = privateStateFile(PENDING_WORKSPACES_FILE)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(list, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
}

/** Durable offline relocation queue. Nothing here mutates live session data. */
export function readPendingRelocations() {
  try {
    const value = JSON.parse(fs.readFileSync(privateStateFile(PENDING_RELOCATIONS_FILE), 'utf8'))
    return Array.isArray(value) ? value.filter(item => item !== null && typeof item === 'object' && typeof item.id === 'string' && Array.isArray(item.sessions)) : []
  } catch {
    return []
  }
}

export function appendPendingRelocation(job) {
  const file = privateStateFile(PENDING_RELOCATIONS_FILE)
  const list = readPendingRelocations()
  const record = { id: `relocation-${randomUUID()}`, createdAt: new Date().toISOString(), ...job }
  list.push(record)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(list, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
  return record
}

function warn(ctx, ...parts) {
  try {
    ctx?.logger?.warn?.('[workspace-tree]', ...parts)
  } catch {
    // Logging must never break a request.
  }
}

function normalizeWorkspaceRecord(value) {
  if (value === null || typeof value !== 'object') return undefined
  if (typeof value.id !== 'string' || value.id.length === 0 || typeof value.title !== 'string') return undefined
  const directories = []
  const seen = new Set()
  for (const entry of Array.isArray(value.directories) ? value.directories : []) {
    if (entry === null || typeof entry !== 'object' || typeof entry.path !== 'string' || entry.path.length === 0) continue
    const pathAbs = path.resolve(entry.path)
    const key = normalizeForCompare(pathAbs)
    if (seen.has(key)) continue
    seen.add(key)
    directories.push({ path: pathAbs, addedAt: typeof entry.addedAt === 'string' ? entry.addedAt : new Date().toISOString() })
  }
  return {
    id: value.id,
    title: value.title,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    directories,
  }
}

function writeWorkspaces(list) {
  const file = privateStateFile(WORKSPACES_FILE)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(list, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
}

function migrateWorkspaces(ctx) {
  const list = []
  let registry
  try {
    registry = requireService(ctx, 'workspaceRegistry')
  } catch {
    registry = undefined
  }
  if (registry !== undefined) {
    const hidden = readHiddenWorkspaceIds()
    for (const entry of registry.list()) {
      if (hidden.has(entry.id)) continue
      const directory = workspaceDirectoryOf(registry, entry)
      list.push({
        id: `workspace-${entry.id}`,
        title: entry.title || (directory === undefined ? '工作区' : path.basename(directory)),
        createdAt: entry.createdAt ?? new Date().toISOString(),
        directories: directory === undefined ? [] : [{ path: directory, addedAt: entry.createdAt ?? new Date().toISOString() }],
      })
    }
  }
  // A named workspace created before multi-directory support has no directory yet.
  for (const pending of readPendingWorkspaces()) {
    if (list.some(item => item.id === pending.id)) continue
    list.push({ id: pending.id, title: pending.title, createdAt: pending.createdAt, directories: [] })
  }
  writeWorkspaces(list)
  return list
}

/** Durable top-level workspaces, each containing zero or more bound directories. */
export function readWorkspaces(ctx) {
  const file = privateStateFile(WORKSPACES_FILE)
  if (!fs.existsSync(file)) return migrateWorkspaces(ctx)
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    throw new Error(`工作区数据无法读取：${errorMessage(error)}`)
  }
  if (!Array.isArray(parsed)) throw new Error('工作区数据格式无效')
  return parsed.map(normalizeWorkspaceRecord).filter(item => item !== undefined)
}

function workspaceView(workspace) {
  return {
    id: workspace.id,
    title: workspace.title,
    createdAt: workspace.createdAt,
    directories: workspace.directories.map(entry => ({ path: entry.path, addedAt: entry.addedAt })),
  }
}

export function workspaceViews(ctx) {
  return readWorkspaces(ctx).map(workspaceView)
}

function createPendingWorkspace(ctx, title) {
  const list = readWorkspaces(ctx)
  const workspace = { id: `pending-${randomUUID()}`, title: validateTitle(title), createdAt: new Date().toISOString(), directories: [] }
  list.unshift(workspace)
  writeWorkspaces(list)
  return workspaceView(workspace)
}

/** Flat directory roots used for filesystem authorization and session grouping. */
function projects(ctx) {
  const roots = []
  for (const workspace of readWorkspaces(ctx)) {
    for (const directory of workspace.directories) {
      roots.push({
        id: workspace.id,
        workspaceId: workspace.id,
        workspaceTitle: workspace.title,
        title: path.basename(directory.path) || directory.path,
        path: directory.path,
      })
    }
  }
  return roots
}

function projectViews(ctx) {
  return workspaceViews(ctx)
}

export function readSessionDirectoryState() {
  try {
    return normalizeDirectoryState(JSON.parse(fs.readFileSync(privateStateFile(SESSION_DIRECTORIES_FILE), 'utf8')))
  } catch {
    return normalizeDirectoryState(null)
  }
}

function writeSessionDirectoryState(state) {
  const file = privateStateFile(SESSION_DIRECTORIES_FILE)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(normalizeDirectoryState(state), null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
}

/**
 * Read session summaries from DSH. If its query index reports a source
 * conflict, degrade to the persistence snapshots instead of failing the whole
 * workspace tree; DSH-owned session files are never repaired from here.
 */
async function rawSessionItems(ctx) {
  try {
    const controller = requireService(ctx, 'sessionController')
    const value = await controller.list({}, signalTimeout())
    return Array.isArray(value.items) ? value.items : []
  } catch (error) {
    warn(ctx, '会话列表读取失败，改用只读持久化快照：', errorMessage(error))
    try {
      const persistence = requireService(ctx, 'sessionPersistence')
      const snapshots = await persistence.list({ signal: signalTimeout() })
      const agents = ctx.get?.('agents') ?? ctx.agents
      const sessions = ctx.get?.('sessions') ?? ctx.sessions
      return snapshots.map(snapshot => {
        const id = snapshot.header.id
        const agent = typeof agents?.get === 'function' ? agents.get(id) : undefined
        const live = typeof sessions?.get === 'function' ? sessions.get(id) : undefined
        return {
          sessionId: id,
          cwd: snapshot.header.cwd,
          updatedAt: Number.isFinite(snapshot.header.createdAt) ? snapshot.header.createdAt : 0,
          running: agent?.status === 'running',
          agentAvailable: agent !== undefined,
          blank: live?.blank === true,
          origin: snapshot.header.origin,
          parentSessionId: snapshot.header.parentSession,
        }
      })
    } catch (fallbackError) {
      warn(ctx, '只读持久化快照也不可用：', errorMessage(fallbackError))
      throw error
    }
  }
}

async function sessionViews(ctx) {
  const items = await rawSessionItems(ctx)
  const deleted = readDeletedSessionIds()
  const registry = ctx.get?.('workspaceRegistry') ?? ctx.workspaceRegistry
  const archivedIds = new Set(registry?.archivedSessionIds ?? [])
  const record = recordSessionDirectories({
    state: readSessionDirectoryState(),
    sessions: items.filter(session => !deleted.has(session.sessionId)),
    workspaces: readWorkspaces(ctx),
    existsDirectory: isDirectory,
  })
  if (record.changed) {
    try { writeSessionDirectoryState(record.state) } catch (error) { warn(ctx, '保存会话目录记录失败：', errorMessage(error)) }
  }
  // Subagent and side conversations are implementation work of a parent
  // session, not independent conversations in a workspace or folder count.
  const visibleItems = items.filter(session => session.origin !== 'subagent' && session.origin !== 'side')
  const present = new Set(items.map(session => session.sessionId))
  let pruned = false
  for (const id of [...deleted]) {
    // DSH keeps a projection cache after its durable JSONL has been removed.
    // A tombstoned live ghost may rewrite it, so clear it on every refresh.
    removeSessionProjectionCache(id)
    if (!present.has(id)) {
      deleted.delete(id)
      pruned = true
    }
  }
  if (pruned) writeDeletedSessionIds(deleted)
  return visibleItems.filter(session => !deleted.has(session.sessionId)).map(session => ({
    id: session.sessionId,
    title: session.projections?.values?.title ?? null,
    cwd: session.cwd ?? null,
    directory: record.directories[session.sessionId] ?? null,
    updatedAt: session.updatedAt,
    running: session.running === true,
    agentAvailable: session.agentAvailable === true,
    blank: session.blank === true,
    origin: session.origin ?? null,
    parentSessionId: session.parentSessionId ?? null,
    archived: archivedIds.has(session.sessionId),
    missingDirectory: typeof session.cwd === 'string' ? !isDirectory(session.cwd) : false,
  }))
}

function isDirectory(full) {
  try {
    return fs.statSync(full).isDirectory()
  } catch {
    return false
  }
}

/** All direct children, including hidden entries. Directories sort before files. */
export function listDirectoryEntries(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).map(entry => {
    const full = path.join(dir, entry.name)
    let type = entry.isDirectory() ? 'dir' : 'file'
    if (entry.isSymbolicLink()) type = isDirectory(full) ? 'dir' : 'file'
    let size
    let mtimeMs
    try {
      const stat = fs.statSync(full)
      size = stat.size
      mtimeMs = stat.mtimeMs
    } catch {
      // A disappearing entry is still listed until the next refresh.
    }
    return { name: entry.name, path: full, type, size, mtimeMs }
  })
  return entries.sort((left, right) => {
    if (left.type !== right.type) return left.type === 'dir' ? -1 : 1
    return left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true })
  })
}

export function validateFolderName(raw) {
  if (typeof raw !== 'string') throw new Error('文件夹名称必须是文本')
  const value = raw.trim()
  if (value.length === 0) throw new Error('文件夹名称不能为空')
  if (value === '.' || value === '..') throw new Error('文件夹名称无效')
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(value)) throw new Error('文件夹名称不能包含 \\ / : * ? " < > |')
  if (/[. ]$/.test(value)) throw new Error('文件夹名称不能以点或空格结尾')
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(value)) throw new Error('文件夹名称是 Windows 保留名')
  if (Buffer.byteLength(value, 'utf8') > 240) throw new Error('文件夹名称过长')
  return value
}

function requireProjectForPath(ctx, candidate) {
  const project = owningProject(projects(ctx), candidate)
  if (project === undefined) throw new Error('路径不在任何已绑定的工作区目录内')
  return project
}

/** Create one direct child folder under an existing directory inside a bound project. */
export function createFolder(ctx, parent, rawName) {
  const parentAbs = path.resolve(parent)
  requireProjectForPath(ctx, parentAbs)
  if (!isDirectory(parentAbs)) throw new Error('父目录不存在或不是文件夹')
  const folderName = validateFolderName(rawName)
  const target = path.join(parentAbs, folderName)
  if (fs.existsSync(target)) throw new Error(`文件夹或文件已存在：${folderName}`)
  fs.mkdirSync(target)
  return { path: target, name: folderName }
}

/** Delete a folder only when it exists and is completely empty. Bound roots are protected. */
export function deleteEmptyFolder(ctx, target) {
  const targetAbs = path.resolve(target)
  const project = requireProjectForPath(ctx, targetAbs)
  if (normalizeForCompare(targetAbs) === normalizeForCompare(project.path)) throw new Error('工作区根目录不能删除')
  let stat
  try {
    stat = fs.lstatSync(targetAbs)
  } catch {
    throw new Error('文件夹不存在或已被移除')
  }
  if (stat.isSymbolicLink()) throw new Error('不能删除符号链接文件夹')
  if (!stat.isDirectory()) throw new Error('目标不是文件夹')
  if (fs.readdirSync(targetAbs).length > 0) throw new Error('文件夹不是空的，只能删除空文件夹')
  fs.rmdirSync(targetAbs)
  return { ok: true, path: targetAbs }
}

function validateTitle(raw) {
  if (typeof raw !== 'string') throw new Error('工作区名称必须是文本')
  const title = raw.trim()
  if (title.length === 0) throw new Error('工作区名称不能为空')
  if (title.length > 120) throw new Error('工作区名称过长')
  return title
}

async function openFolder(ctx, target) {
  const targetAbs = path.resolve(target)
  requireProjectForPath(ctx, targetAbs)
  if (!isDirectory(targetAbs)) throw new Error('要打开的路径不存在或不是文件夹')
  const desktop = ctx.get?.('desktopFiles') ?? ctx.desktopFiles
  if (desktop?.open) {
    await desktop.open({ path: targetAbs }, signalTimeout())
    return
  }
  if (process.platform !== 'win32') throw new Error('当前平台不支持从资源管理器打开文件夹')
  const child = spawn('explorer.exe', [targetAbs], { detached: true, stdio: 'ignore' })
  child.unref()
}

/** Open only the containing directory of an existing file; never launch or reveal the file itself. */
async function openFileContainingFolder(ctx, target) {
  const fileAbs = path.resolve(target)
  requireProjectForPath(ctx, fileAbs)
  let stat
  try { stat = fs.statSync(fileAbs) } catch { throw new Error('要打开的文件不存在') }
  if (!stat.isFile()) throw new Error('要打开的路径不存在或不是文件')
  await openFolder(ctx, path.dirname(fileAbs))
}

async function createSessionAt(ctx, cwd) {
  const cwdAbs = path.resolve(cwd)
  requireProjectForPath(ctx, cwdAbs)
  if (!isDirectory(cwdAbs)) throw new Error('目标文件夹不存在')
  const registry = requireService(ctx, 'workspaceRegistry')
  let workspace = registry.list().find(item => {
    const directory = workspaceDirectoryOf(registry, item)
    return directory !== undefined && normalizeForCompare(directory) === normalizeForCompare(cwdAbs)
  })
  if (workspace === undefined) {
    // A dedicated exact-cwd registration lets the built-in conversation UI
    // attach and open this folder's session. Hide it from top-level projects.
    workspace = await registry.create(cwdAbs)
    const hidden = readHiddenWorkspaceIds()
    hidden.add(workspace.id)
    writeHiddenWorkspaceIds(hidden)
  }
  const value = await requireService(ctx, 'sessionController').create({ workspaceId: workspace.id })
  return { sessionId: value.sessionId, agentPreset: value.agentPreset }
}

async function ensureRegistryWorkspace(ctx, dir) {
  const registry = requireService(ctx, 'workspaceRegistry')
  let workspace = registry.list().find(item => {
    const directory = workspaceDirectoryOf(registry, item)
    return directory !== undefined && normalizeForCompare(directory) === normalizeForCompare(dir)
  })
  if (workspace === undefined) workspace = await registry.create(dir, path.basename(dir) || undefined)
  return workspace
}

/** Directory used by the auto-created default workspace. */
export function defaultWorkspaceDirectory() {
  return path.join(resolveHome(), 'workspace')
}

function ensureDefaultDirectory(dir) {
  if (!isDirectory(dir)) {
    try { fs.mkdirSync(dir, { recursive: true }) } catch (error) { throw new Error(`无法创建默认工作区目录：${errorMessage(error)}`) }
  }
  if (!isDirectory(dir)) throw new Error(`无法创建默认工作区目录：${dir}`)
}

/**
 * Resolve the default workspace for native New Session actions. Prefer the
 * existing "默认工作区" (or a workspace already owning <DSH_HOME>/workspace);
 * when neither exists, create the workspace and bind that directory.
 */
export async function resolveDefaultWorkspace(ctx) {
  const defaultDir = path.resolve(defaultWorkspaceDirectory())
  const defaultKey = normalizeForCompare(defaultDir)
  const list = readWorkspaces(ctx)
  let workspace = list.find(item => item.title === DEFAULT_WORKSPACE_TITLE)
    ?? list.find(item => item.directories.some(entry => normalizeForCompare(entry.path) === defaultKey))
  let created = false
  if (workspace === undefined) {
    ensureDefaultDirectory(defaultDir)
    const pending = createPendingWorkspace(ctx, DEFAULT_WORKSPACE_TITLE)
    await bindPendingWorkspace(ctx, pending.id, defaultDir)
    workspace = readWorkspaces(ctx).find(item => item.id === pending.id)
    created = true
  }
  if (workspace === undefined) throw new Error('默认工作区创建失败')
  let directory = workspace.directories.find(entry => normalizeForCompare(entry.path) === defaultKey)?.path
  if (directory === undefined) directory = workspace.directories.find(entry => isDirectory(entry.path))?.path
  if (directory === undefined) {
    const owner = list.find(item => item.id !== workspace.id && item.directories.some(entry => normalizeForCompare(entry.path) === defaultKey))
    if (owner !== undefined) {
      workspace = owner
      directory = owner.directories.find(entry => normalizeForCompare(entry.path) === defaultKey)?.path
    } else {
      ensureDefaultDirectory(defaultDir)
      const bound = await bindPendingWorkspace(ctx, workspace.id, defaultDir)
      directory = bound.directory.path
      if (directory === undefined) directory = defaultDir
    }
  }
  if (directory !== undefined && normalizeForCompare(directory) === defaultKey && !isDirectory(directory)) ensureDefaultDirectory(directory)
  if (directory === undefined || !isDirectory(directory)) throw new Error('默认工作区没有可用的绑定目录')
  const registered = await ensureRegistryWorkspace(ctx, directory)
  const workspaceId = registered?.id ?? registered?.workspaceId
  if (typeof workspaceId !== 'string' || workspaceId.length === 0) throw new Error('无法注册默认工作区的原生会话目录')
  return { workspaceId, pluginWorkspaceId: workspace.id, title: workspace.title, directory, created }
}

async function removeWorkspace(ctx, id) {
  const list = readWorkspaces(ctx)
  const removed = list.find(workspace => workspace.id === id)
  const next = list.filter(workspace => workspace.id !== id)
  if (next.length === list.length) return false
  writeWorkspaces(next)
  try {
    await pruneUnboundRegistrations(ctx, removed?.directories ?? [], next)
  } catch (error) {
    warn(ctx, '移除工作区后清理内部目录登记失败：', errorMessage(error))
  }
  return true
}

async function renameWorkspace(ctx, id, title) {
  const cleanTitle = validateTitle(title)
  const list = readWorkspaces(ctx)
  const workspace = list.find(item => item.id === id)
  if (workspace === undefined) throw new Error('工作区不存在')
  workspace.title = cleanTitle
  writeWorkspaces(list)
  return { title: cleanTitle }
}

async function bindPendingWorkspace(ctx, id, dir) {
  const list = readWorkspaces(ctx)
  const workspace = list.find(item => item.id === id)
  if (workspace === undefined) throw new Error('工作区不存在')
  if (typeof dir !== 'string' || !path.isAbsolute(dir)) throw new Error('请选择一个存在的绝对目录路径')
  const dirAbs = path.resolve(dir)
  if (!isDirectory(dirAbs)) throw new Error('请选择一个存在的绝对目录路径')
  const owner = list.find(item => item.directories.some(entry => normalizeForCompare(entry.path) === normalizeForCompare(dirAbs)))
  if (owner !== undefined) {
    throw new Error(owner.id === workspace.id ? '该目录已经绑定到当前工作区' : `该目录已经绑定到工作区「${owner.title}」`)
  }
  const registered = await ensureRegistryWorkspace(ctx, dirAbs)
  const directory = { path: workspaceDirectoryOf(requireService(ctx, 'workspaceRegistry'), registered) ?? dirAbs, addedAt: new Date().toISOString() }
  workspace.directories.push(directory)
  writeWorkspaces(list)
  return { workspace: workspaceView(workspace), directory }
}

async function addWorkspace(ctx, dir, title) {
  const titleValue = typeof title === 'string' && title.trim().length > 0 ? validateTitle(title) : path.basename(path.resolve(dir))
  const created = createPendingWorkspace(ctx, titleValue)
  const bound = await bindPendingWorkspace(ctx, created.id, dir)
  return { id: bound.workspace.id, title: bound.workspace.title, path: bound.directory.path, directories: bound.workspace.directories }
}

async function removeDirectoryFromWorkspace(ctx, workspaceId, directoryPath) {
  const list = readWorkspaces(ctx)
  const workspace = list.find(item => item.id === workspaceId)
  if (workspace === undefined) throw new Error('工作区不存在')
  const before = workspace.directories.length
  const removedDirectories = workspace.directories.filter(entry => normalizeForCompare(entry.path) === normalizeForCompare(directoryPath))
  workspace.directories = workspace.directories.filter(entry => normalizeForCompare(entry.path) !== normalizeForCompare(directoryPath))
  if (workspace.directories.length === before) return false
  writeWorkspaces(list)
  try {
    await pruneUnboundRegistrations(ctx, removedDirectories, list)
  } catch (error) {
    warn(ctx, '解除目录后清理内部目录登记失败：', errorMessage(error))
  }
  return true
}

/**
 * Change which named workspace owns one bound root. This only rewrites the
 * plugin's workspace records; files, sessions and DSH's native registration
 * stay untouched. A new empty workspace can be a target.
 */
export function moveBoundDirectory(ctx, fromId, toId, directoryPath) {
  if (typeof fromId !== 'string' || typeof toId !== 'string' || fromId === toId) throw new Error('请选择另一个目标工作区')
  if (typeof directoryPath !== 'string') throw new Error('缺少源目录')
  const list = readWorkspaces(ctx)
  const source = list.find(item => item.id === fromId)
  const target = list.find(item => item.id === toId)
  if (source === undefined) throw new Error('源工作区不存在')
  if (target === undefined) throw new Error('目标工作区不存在')
  const key = normalizeForCompare(directoryPath)
  const directory = source.directories.find(entry => normalizeForCompare(entry.path) === key)
  if (directory === undefined) throw new Error('该目录不在源工作区中')
  if (target.directories.some(entry => normalizeForCompare(entry.path) === key)) throw new Error('目标工作区已经绑定该目录')
  source.directories = source.directories.filter(entry => normalizeForCompare(entry.path) !== key)
  target.directories.push(directory)
  writeWorkspaces(list)
  return { from: workspaceView(source), to: workspaceView(target), directory: { path: directory.path, addedAt: directory.addedAt } }
}

function appendRelocationHistory(entry) {
  try {
    const file = privateStateFile('relocation-history.json')
    let history = []
    try { history = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { history = [] }
    if (!Array.isArray(history)) history = []
    history.push({ at: new Date().toISOString(), ...entry })
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const temp = `${file}.${process.pid}.tmp`
    fs.writeFileSync(temp, JSON.stringify(history, null, 2) + '\n', 'utf8')
    fs.renameSync(temp, file)
  } catch {
    // History is diagnostic only and must not turn a committed relocation into a reported failure.
  }
}

async function ensureNativeWorkspaceRegistration(ctx, directory) {
  try {
    const registry = requireService(ctx, 'workspaceRegistry')
    const key = normalizeForCompare(directory)
    if (registry.list().some(item => {
      const current = workspaceDirectoryOf(registry, item)
      return current !== undefined && normalizeForCompare(current) === key
    })) return
    if (typeof registry.create === 'function') await registry.create(path.resolve(directory))
  } catch (error) {
    warn(ctx, '目录已重新绑定，但同步 DSH 原生工作区登记失败：', errorMessage(error))
  }
}

/**
 * Rebind one root in plugin metadata only. DSH session files and headers are
 * immutable here: the last live session can still carry an old header in
 * memory, so rewriting its artifact underneath DSH causes source conflicts.
 * The plugin records effective session directories and maps affected sessions
 * to the new root (or root fallback) instead.
 */
async function applyWorkspaceRebind(ctx, { workspaceId, oldRoot, newRoot, kind }) {
  if (typeof oldRoot !== 'string' || typeof newRoot !== 'string' || !path.isAbsolute(oldRoot) || !path.isAbsolute(newRoot)) throw new Error('请选择有效的新目录')
  const wantedOld = path.resolve(oldRoot)
  const newAbs = path.resolve(newRoot)
  const list = readWorkspaces(ctx)
  const workspace = list.find(item => item.id === workspaceId)
  if (workspace === undefined) throw new Error('工作区不存在')
  const entry = workspace.directories.find(item => normalizeForCompare(item.path) === normalizeForCompare(wantedOld))
  if (entry === undefined) throw new Error('该目录没有绑定到当前工作区')
  if (!isDirectory(newAbs)) throw new Error('新目录不存在或不是文件夹')
  for (const owner of list) {
    for (const directory of owner.directories) {
      if (directory === entry || normalizeForCompare(directory.path) !== normalizeForCompare(newAbs)) continue
      throw new Error(owner.id === workspaceId ? '新目录已经绑定到当前工作区的其他目录' : `新目录已经绑定到工作区「${owner.title}」`)
    }
  }
  let rawItems = []
  try { rawItems = await rawSessionItems(ctx) } catch (error) {
    warn(ctx, '重绑目录时未能读取会话列表，将只重映射已记录会话：', errorMessage(error))
  }
  const oldAbs = path.resolve(entry.path)
  const previousPath = entry.path
  const remap = remapSessionDirectories({
    state: readSessionDirectoryState(),
    sessions: rawItems,
    oldRoot: oldAbs,
    newRoot: newAbs,
    existsDirectory: isDirectory,
  })
  entry.path = newAbs
  writeWorkspaces(list)
  try {
    writeSessionDirectoryState(remap.state)
  } catch (error) {
    entry.path = previousPath
    writeWorkspaces(list)
    throw new Error(`保存会话目录记录失败，已恢复原绑定：${errorMessage(error)}`)
  }
  await ensureNativeWorkspaceRegistration(ctx, newAbs)
  const result = {
    workspaceId,
    oldRoot: oldAbs,
    newRoot: newAbs,
    remappedSessions: remap.changedIds,
    metadataOnly: true,
  }
  appendRelocationHistory({ status: 'completed', kind, ...result })
  return result
}

/**
 * Recover a workspace when a whole DSH_HOME was moved and its bound folder
 * now lives at `<new DSH_HOME>/<old folder name>`. Only an unambiguous
 * candidate qualifies. This is a metadata rebind with root fallback; DSH
 * session artifacts are never touched.
 */
export async function recoverHomeRelocations(ctx, { home = resolveHome() } = {}) {
  const workspaces = readWorkspaces(ctx)
  const plans = planHomeRelocations({ workspaces, home, existsDirectory: isDirectory })
  if (plans.length === 0) return { applied: [], skipped: [] }
  const applied = []
  const skipped = []
  for (const candidate of plans) {
    try {
      applied.push(await applyWorkspaceRebind(ctx, { ...candidate, kind: 'auto' }))
    } catch (error) {
      const reason = errorMessage(error)
      skipped.push({ ...candidate, reason })
      warn(ctx, `目录 ${candidate.oldRoot} 尚未自动重新绑定：${reason}`)
    }
  }
  return { applied, skipped }
}

/** Metadata-only root rebind used by the context-menu action. */
export async function relocateWorkspaceRoot(ctx, workspaceId, oldRoot, newRoot) {
  return applyWorkspaceRebind(ctx, { workspaceId, oldRoot, newRoot, kind: 'manual' })
}

/**
 * Queue an offline root relocation after an external filesystem move. The
 * persisted workspace paths and session artifacts change only when the
 * offline executor runs with DSH closed.
 */
export async function queueRootRelocation(ctx, workspaceId, oldRoot, newRoot) {
  if (typeof oldRoot !== 'string' || typeof newRoot !== 'string' || !path.isAbsolute(oldRoot) || !path.isAbsolute(newRoot)) throw new Error('请选择有效的新目录')
  const oldAbs = path.resolve(oldRoot)
  const newAbs = path.resolve(newRoot)
  if (isDirectory(oldAbs)) throw new Error('旧目录仍存在，不需要重新定位')
  if (!isDirectory(newAbs)) throw new Error('新目录不存在或不是文件夹')
  if (!readWorkspaces(ctx).some(item => item.directories.some(entry => normalizeForCompare(entry.path) === normalizeForCompare(oldAbs)))) throw new Error('旧目录没有绑定到任何工作区')
  if (readWorkspaces(ctx).some(item => item.directories.some(entry => normalizeForCompare(entry.path) === normalizeForCompare(newAbs)))) throw new Error('新目录已经绑定到工作区')
  const workspaces = readWorkspaces(ctx)
  const sessions = await rawSessionItems(ctx)
  // Include subagent/side artifacts too: they live in the same project bucket
  // and would otherwise be left behind when the old project directory moves.
  const plan = planRootRelocation({ workspaces, workspaceId, oldRoot: oldAbs, newRoot: newAbs, exists: isDirectory, sessions: sessions.map(item => ({ id: item.sessionId, cwd: item.cwd })) })
  const job = appendPendingRelocation({
    kind: 'workspace-root', workspaceId, oldRoot: oldAbs, newRoot: newAbs,
    workspaceUpdates: [{ workspaceId, fromRoot: oldAbs, toRoot: newAbs }],
    sessions: plan.sessions.map(item => ({ sessionId: item.sessionId, fromCwd: item.from, toCwd: item.to })),
  })
  return { ...job, restartRequired: true }
}

/** Legacy offline queue retained for compatibility with older queued work. */
export async function queueSessionRelocation(ctx, sessionId, toCwd) {
  const sessions = await sessionViews(ctx)
  const session = sessions.find(item => item.id === sessionId)
  if (session === undefined) throw new Error('会话不存在或已删除')
  const target = path.resolve(toCwd)
  if (!isDirectory(target)) throw new Error('目标目录不存在或不是文件夹')
  const targetKey = normalizeForCompare(target)
  if (!readWorkspaces(ctx).some(item => item.directories.some(entry => isUnderPath(entry.path, target)))) throw new Error('目标目录不在任何已绑定的工作区目录内')
  const plan = planSessionRelocation({ session, newDirectory: target })
  if (typeof plan.from === 'string' && normalizeForCompare(plan.from) === targetKey) throw new Error('会话已经绑定到该目录')
  const job = appendPendingRelocation({ kind: 'session', sessions: [{ sessionId, fromCwd: plan.from, toCwd: target }] })
  return { ...job, restartRequired: true }
}

/** Remove no-longer-needed offline jobs for one session after its live metadata update. */
function removePendingSessionJobs(sessionId) {
  const file = privateStateFile(PENDING_RELOCATIONS_FILE)
  let queue
  try { queue = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return 0 }
  if (!Array.isArray(queue)) return 0
  const next = queue.filter(job => {
    if (job?.kind !== 'session' || !Array.isArray(job.sessions) || job.sessions.length === 0) return true
    return !job.sessions.every(item => item?.sessionId === sessionId)
  })
  if (next.length === queue.length) return 0
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(next, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
  return queue.length - next.length
}

/**
 * Change one idle session's plugin-owned directory immediately. This updates
 * only session-directories.json (the UI grouping/count source); DSH session
 * headers and event files remain untouched. Obsolete offline jobs for this
 * session are dropped so a later manual executor cannot move stale files.
 */
export async function relocateSessionNow(ctx, sessionId, toCwd) {
  if (typeof toCwd !== 'string' || !path.isAbsolute(toCwd)) throw new Error('请选择有效的目标文件夹')
  const target = path.resolve(toCwd)
  if (!isDirectory(target)) throw new Error('目标目录不存在或不是文件夹')
  const workspaces = readWorkspaces(ctx)
  if (!workspaces.some(item => item.directories.some(entry => isUnderPath(entry.path, target)))) throw new Error('目标目录不在任何已绑定的工作区目录内')
  const sessions = await sessionViews(ctx)
  const session = sessions.find(item => item.id === sessionId)
  if (session === undefined) throw new Error('会话不存在或已删除')
  if (session.running === true) throw new Error('会话正在运行，请先停止再更换目录')
  let removedPendingJobs = 0
  try {
    removedPendingJobs = removePendingSessionJobs(sessionId)
  } catch (error) {
    warn(ctx, '清理旧离线任务失败：', errorMessage(error))
  }
  const previous = typeof session.directory === 'string' && session.directory.length > 0 ? session.directory : session.cwd
  if (typeof previous === 'string' && normalizeForCompare(previous) === normalizeForCompare(target)) throw new Error('会话已经在该目录')
  const state = readSessionDirectoryState()
  state.sessions[sessionId] = { path: target, updatedAt: new Date().toISOString() }
  writeSessionDirectoryState(state)
  appendRelocationHistory({ status: 'completed', kind: 'session-live', sessionId, from: previous ?? null, to: target, removedPendingJobs, metadataOnly: true })
  return { sessionId, from: previous ?? null, to: target, removedPendingJobs, metadataOnly: true }
}

function isUnderPath(root, candidate) {
  const r = normalizeForCompare(root)
  const c = normalizeForCompare(candidate)
  return c === r || c.startsWith(r + '\\')
}

async function pruneUnboundRegistrations(ctx, removedDirectories, remainingWorkspaces) {
  if (removedDirectories.length === 0) return
  const registry = requireService(ctx, 'workspaceRegistry')
  const stillBound = new Set(remainingWorkspaces.flatMap(workspace => workspace.directories.map(entry => normalizeForCompare(entry.path))))
  const hidden = readHiddenWorkspaceIds()
  let hiddenChanged = false
  for (const directory of removedDirectories) {
    if (stillBound.has(normalizeForCompare(directory.path))) continue
    const registered = registry.list().find(item => {
      const current = workspaceDirectoryOf(registry, item)
      return current !== undefined && normalizeForCompare(current) === normalizeForCompare(directory.path)
    })
    if (registered === undefined) continue
    const registeredRoot = workspaceDirectoryOf(registry, registered)
    for (const child of registry.list()) {
      const childRoot = workspaceDirectoryOf(registry, child)
      if (child.id !== registered.id && hidden.has(child.id) && registeredRoot !== undefined && childRoot !== undefined && isInsideRoot(registeredRoot, childRoot)) {
        await registry.delete(child.id)
        hidden.delete(child.id)
        hiddenChanged = true
      }
    }
    await registry.delete(registered.id)
    if (hidden.delete(registered.id)) hiddenChanged = true
  }
  if (hiddenChanged) writeHiddenWorkspaceIds(hidden)
}

/**
 * Permanently remove an idle, closed session's persisted JSONL directory.
 * DSH 0.3.0-rc.4 exposes no delete API; this uses the trusted persistence
 * location, never a client-supplied path. Live/running sessions are refused.
 */
export async function deleteSessionById(ctx, sessionId) {
  if (typeof sessionId !== 'string' || sessionId.length === 0) throw new Error('缺少会话 ID')
  const controller = requireService(ctx, 'sessionController')
  const listed = await controller.list({}, signalTimeout())
  const summary = (listed.items ?? []).find(item => item.sessionId === sessionId)
  if (summary === undefined) throw new Error('会话不存在或已经删除')
  if (summary.running === true) throw new Error('会话正在运行，不能删除')
  const persistence = requireService(ctx, 'sessionPersistence')
  const snapshots = await persistence.list({ signal: signalTimeout() })
  const snapshot = snapshots.find(item => item.header.id === sessionId)
  if (snapshot?.location?.path === undefined) throw new Error('找不到该会话的持久化文件，无法删除')
  if (snapshot.location.kind !== 'jsonl') throw new Error(`当前会话存储类型不支持安全删除：${snapshot.location.kind}`)
  const sessionDir = path.dirname(snapshot.location.path)
  if (path.basename(sessionDir) !== sessionId) throw new Error('会话存储目录校验失败，已取消删除')
  const rel = path.relative(path.join(resolveHome(), 'sessions'), sessionDir)
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('会话存储目录不在当前 DSH 会话根下，已取消删除')
  if (!fs.existsSync(sessionDir)) throw new Error('会话存储目录不存在')
  fs.rmSync(sessionDir, { recursive: true, force: true })
  const projectionCacheRemoved = removeSessionProjectionCache(sessionId)
  // An idle live Agent can still be referenced by DSH until the Host restarts.
  // Its durable log is already gone; hide that in-memory ghost immediately and
  // keep the tombstone until the next listing no longer observes the id.
  const tombstones = readDeletedSessionIds()
  tombstones.add(sessionId)
  writeDeletedSessionIds(tombstones)
  try {
    const registry = requireService(ctx, 'workspaceRegistry')
    const hidden = readHiddenWorkspaceIds()
    let hiddenChanged = false
    for (const workspace of registry.list()) {
      if (!workspace.sessionIds.includes(sessionId)) continue
      await workspace.detachSession(sessionId)
      if (hidden.has(workspace.id) && workspace.sessionIds.length === 0) {
        await registry.delete(workspace.id)
        hidden.delete(workspace.id)
        hiddenChanged = true
      }
    }
    if (hiddenChanged) writeHiddenWorkspaceIds(hidden)
  } catch (error) {
    warn(ctx, '会话文件已删除，但清理工作区会话引用失败：', errorMessage(error))
  }
  return { deleted: sessionId, projectionCacheRemoved }
}

/**
 * Destructively remove a workspace that has at least one missing bound root,
 * including every session under its recorded directories. User project files
 * are never touched. Any running session rejects the whole purge preflight.
 */
export async function purgeAbnormalWorkspace(ctx, workspaceId) {
  const workspaces = readWorkspaces(ctx)
  const workspace = workspaces.find(item => item.id === workspaceId)
  if (workspace === undefined) throw new Error('工作区不存在')
  const missing = missingDirectories([workspace], isDirectory)
  if (missing.length === 0) throw new Error('该工作区没有失效目录，请使用普通移除（保留会话）')
  const sessions = await sessionViews(ctx)
  const affected = sessionsBoundToWorkspace(workspaces, workspaceId, sessions.map(session => ({ ...session, cwd: session.directory ?? session.cwd })))
  if (affected.some(session => session.running === true)) throw new Error('工作区中仍有运行中的会话，请先全部停止')
  const deleted = []
  for (const session of affected) {
    await deleteSessionById(ctx, session.id)
    deleted.push(session.id)
  }
  await removeWorkspace(ctx, workspaceId)
  return { deletedWorkspace: workspaceId, deletedSessions: deleted }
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
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('not object')
        resolve(value)
      } catch {
        reject(new Error('请求体不是有效的 JSON 对象'))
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

/** Drop only internal registrations whose directory no longer exists and that no visible workspace references. */
async function cleanupOrphanRegistrations(ctx) {
  try {
    const registry = requireService(ctx, 'workspaceRegistry')
    const bound = new Set(readWorkspaces(ctx).flatMap(workspace => workspace.directories.map(entry => normalizeForCompare(entry.path))))
    for (const workspace of registry.list()) {
      const directory = workspaceDirectoryOf(registry, workspace)
      if (directory === undefined) continue
      if (bound.has(normalizeForCompare(directory))) continue
      if (fs.existsSync(directory)) continue
      await registry.delete(workspace.id)
    }
  } catch (error) {
    warn(ctx, '启动时清理失效目录登记失败：', errorMessage(error))
  }
}

export function apply(ctx) {
  for (const id of readDeletedSessionIds()) removeSessionProjectionCache(id)
  void cleanupOrphanRegistrations(ctx)
  let recovery
  const ensureRecovered = () => {
    if (recovery === undefined) {
      recovery = recoverHomeRelocations(ctx).catch(error => {
        warn(ctx, '启动时检查目录迁移失败：', errorMessage(error))
        return { applied: [], skipped: [] }
      })
    }
    return recovery
  }
  void ensureRecovered()
  async function handler(req, res) {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const sub = url.pathname.slice(ROUTE_PREFIX.length).replace(/\/+$/, '') || '/state'
      const method = (req.method ?? 'GET').toUpperCase()

      if (method === 'GET' && sub === '/state') {
        await ensureRecovered()
        const [sessions] = await Promise.all([sessionViews(ctx)])
        const workspaces = workspaceViews(ctx)
        sendJson(res, 200, { ok: true, workspaces, missingDirectories: missingDirectories(workspaces, isDirectory), sessions })
        return
      }
      if (method === 'GET' && sub === '/tabs') {
        sendJson(res, 200, { ok: true, ...readTabsState() })
        return
      }
      if (method === 'POST' && sub === '/tabs/closed-all') {
        const body = await readJsonBody(req)
        if (typeof body.closed !== 'boolean') throw new Error('closed 必须是布尔值')
        writeTabsClosedAll(body.closed)
        sendJson(res, 200, { ok: true, ...readTabsState() })
        return
      }
      if (method === 'POST' && sub === '/tabs/state') {
        const body = await readJsonBody(req)
        if (body.closedAll !== undefined && typeof body.closedAll !== 'boolean') throw new Error('closedAll 必须是布尔值')
        if (body.order !== undefined && !Array.isArray(body.order)) throw new Error('order 必须是数组')
        if (body.minimized !== undefined && !Array.isArray(body.minimized)) throw new Error('minimized 必须是数组')
        sendJson(res, 200, { ok: true, ...writeTabsState(body) })
        return
      }
      if (method === 'GET' && sub === '/dir') {
        const target = path.resolve(url.searchParams.get('path') ?? '')
        requireProjectForPath(ctx, target)
        if (!isDirectory(target)) throw new Error('目录不存在或不是文件夹')
        sendJson(res, 200, { ok: true, path: target, name: path.basename(target), entries: listDirectoryEntries(target) })
        return
      }
      if (method === 'POST' && sub === '/workspace/add') {
        const body = await readJsonBody(req)
        const dir = path.resolve(typeof body.path === 'string' ? body.path : '')
        if (!path.isAbsolute(typeof body.path === 'string' ? body.path : '') || !isDirectory(dir)) throw new Error('请选择一个存在的绝对目录路径')
        const title = typeof body.title === 'string' && body.title.trim().length > 0 ? validateTitle(body.title) : undefined
        const workspace = await addWorkspace(ctx, dir, title)
        sendJson(res, 200, { ok: true, workspace })
        return
      }
      if (method === 'POST' && sub === '/workspace/pending/create') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, workspace: createPendingWorkspace(ctx, body.title) })
        return
      }
      if (method === 'POST' && sub === '/workspace/default/resolve') {
        sendJson(res, 200, { ok: true, ...(await resolveDefaultWorkspace(ctx)) })
        return
      }
      if (method === 'POST' && sub === '/workspace/bind') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await bindPendingWorkspace(ctx, body.id, body.path)) })
        return
      }
      if (method === 'POST' && sub === '/workspace/directory/remove') {
        const body = await readJsonBody(req)
        const removed = await removeDirectoryFromWorkspace(ctx, body.id, body.path)
        sendJson(res, 200, { ok: true, removed })
        return
      }
      if (method === 'POST' && sub === '/workspace/directory/move') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...moveBoundDirectory(ctx, body.fromId, body.toId, body.path) })
        return
      }
      if (method === 'POST' && sub === '/workspace/relocate') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await relocateWorkspaceRoot(ctx, body.workspaceId, body.oldRoot, body.newRoot)) })
        return
      }
      if (method === 'POST' && sub === '/session/relocate') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await relocateSessionNow(ctx, body.sessionId, body.toCwd)) })
        return
      }
      if (method === 'POST' && sub === '/workspace/rename') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await renameWorkspace(ctx, body.id, body.title)) })
        return
      }
      if (method === 'POST' && sub === '/workspace/remove') {
        const body = await readJsonBody(req)
        const removed = await removeWorkspace(ctx, body.id)
        sendJson(res, 200, { ok: true, removed })
        return
      }
      if (method === 'POST' && sub === '/workspace/purge-abnormal') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await purgeAbnormalWorkspace(ctx, body.id)) })
        return
      }
      if (method === 'POST' && sub === '/folder/create') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...createFolder(ctx, body.parent, body.name) })
        return
      }
      if (method === 'POST' && sub === '/folder/delete') {
        const body = await readJsonBody(req)
        sendJson(res, 200, deleteEmptyFolder(ctx, body.path))
        return
      }
      if (method === 'POST' && sub === '/folder/open') {
        const body = await readJsonBody(req)
        await openFolder(ctx, body.path)
        sendJson(res, 200, { ok: true })
        return
      }
      if (method === 'POST' && sub === '/file/open-folder') {
        const body = await readJsonBody(req)
        await openFileContainingFolder(ctx, body.path)
        sendJson(res, 200, { ok: true })
        return
      }
      if (method === 'POST' && sub === '/session/create') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await createSessionAt(ctx, body.cwd)) })
        return
      }
      if (method === 'POST' && sub === '/session/delete') {
        const body = await readJsonBody(req)
        sendJson(res, 200, { ok: true, ...(await deleteSessionById(ctx, body.sessionId)) })
        return
      }
      sendJson(res, 404, { ok: false, error: '未知接口' })
    } catch (error) {
      warn(ctx, errorMessage(error))
      sendJson(res, 400, { ok: false, error: errorMessage(error) })
    }
  }

  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler }))
}

export const __testing = { projects, projectViews, workspaceViews, readWorkspaces, writeWorkspaces, sessionViews, isDirectory, validateTitle, createSessionAt, addWorkspace, removeWorkspace, renameWorkspace, createPendingWorkspace, bindPendingWorkspace, resolveDefaultWorkspace, defaultWorkspaceDirectory, removeDirectoryFromWorkspace, moveBoundDirectory, purgeAbnormalWorkspace, readPendingWorkspaces, readHiddenWorkspaceIds, writeHiddenWorkspaceIds, readDeletedSessionIds, writeDeletedSessionIds, removeSessionProjectionCache, readTabsClosedAll, writeTabsClosedAll, readTabsState, writeTabsState, readSessionDirectoryState, writeSessionDirectoryState }
