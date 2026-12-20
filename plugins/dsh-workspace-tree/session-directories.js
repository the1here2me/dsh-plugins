/**
 * Pure session-to-directory bookkeeping for workspace-tree.
 *
 * DSH session headers are immutable sources owned by DSH. A workspace move or
 * rebind must therefore not rewrite them while DSH is running. The plugin
 * records its own display directory for every session instead, and resolves
 * stale paths through explicit old-root -> new-root aliases with a root
 * fallback for subdirectories that no longer exist.
 */
import path from 'node:path'
import { isWithin, pathKey, rebasePath } from './relocate.js'

export function normalizeDirectoryState(value) {
  const sessions = {}
  const rawSessions = value !== null && typeof value === 'object' && value.sessions !== null && typeof value.sessions === 'object' && !Array.isArray(value.sessions)
    ? value.sessions
    : {}
  for (const [id, record] of Object.entries(rawSessions)) {
    if (id.length === 0 || record === null || typeof record !== 'object' || typeof record.path !== 'string' || record.path.trim().length === 0) continue
    if (!path.isAbsolute(record.path)) continue
    sessions[id] = {
      path: path.resolve(record.path),
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
    }
  }
  const aliases = []
  const seen = new Set()
  for (const entry of Array.isArray(value?.aliases) ? value.aliases : []) {
    if (entry === null || typeof entry !== 'object' || typeof entry.from !== 'string' || typeof entry.to !== 'string') continue
    if (!path.isAbsolute(entry.from) || !path.isAbsolute(entry.to)) continue
    const from = path.resolve(entry.from)
    const to = path.resolve(entry.to)
    const key = `${pathKey(from)}\u0000${pathKey(to)}`
    if (seen.has(key)) continue
    seen.add(key)
    aliases.push({ from, to, updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : '' })
  }
  return { version: 1, sessions, aliases }
}

/** Follow recorded old-root aliases, with a root fallback for missing subdirectories. */
export function resolveDirectoryAlias(state, candidate, existsDirectory = () => false) {
  let current = path.resolve(candidate)
  const seen = new Set([pathKey(current)])
  for (let pass = 0; pass <= state.aliases.length; pass += 1) {
    let matched = false
    for (const alias of state.aliases) {
      if (!isWithin(alias.from, current)) continue
      const expected = rebasePath(alias.from, alias.to, current)
      if (expected === null) continue
      const next = pathKey(expected) === pathKey(alias.to) || existsDirectory(expected)
        ? path.resolve(expected)
        : path.resolve(alias.to)
      if (pathKey(next) === pathKey(current)) continue
      current = next
      matched = true
      break
    }
    if (!matched || seen.has(pathKey(current))) break
    seen.add(pathKey(current))
  }
  return current
}

function matchingMissingRoot(candidate, roots) {
  const matches = []
  let cursor = path.resolve(candidate)
  for (let depth = 0; depth < 64; depth += 1) {
    const base = path.basename(cursor).toLowerCase()
    for (const root of roots) {
      if (path.basename(root).toLowerCase() === base) matches.push(path.resolve(root))
    }
    const parent = path.dirname(cursor)
    if (parent === cursor) break
    cursor = parent
  }
  return [...new Map(matches.map(root => [pathKey(root), root])).values()]
}

/**
 * Effective display directory for one session. A plugin record that still
 * points at an existing directory inside a bound root is authoritative and
 * must not be re-mapped by a root alias: otherwise an explicit per-session
 * move into an earlier rebound root is silently undone on the next read.
 * Aliases apply only when no valid explicit record exists. Missing paths
 * whose ancestor name matches exactly one live bound root fall back to that
 * root; ambiguous matches are left unassigned.
 */
export function resolveSessionDirectory({ state, session, workspaces, existsDirectory = () => false }) {
  const normalized = normalizeDirectoryState(state)
  const roots = []
  for (const workspace of workspaces ?? []) {
    for (const entry of workspace.directories ?? []) {
      if (typeof entry.path === 'string' && isDirectoryLike(entry.path, existsDirectory)) roots.push(path.resolve(entry.path))
    }
  }
  if (roots.length === 0) return null
  const recorded = normalized.sessions[session.id]?.path
  if (typeof recorded === 'string' && recorded.length > 0) {
    const resolved = path.resolve(recorded)
    const owners = roots.filter(root => isWithin(root, resolved)).sort((left, right) => right.length - left.length)
    if (owners.length > 0) {
      const owner = owners[0]
      if (pathKey(resolved) === pathKey(owner) || isDirectoryLike(resolved, existsDirectory)) return resolved
    }
  }
  const candidates = [recorded, session.cwd].filter(value => typeof value === 'string' && value.length > 0)
  for (const candidate of candidates) {
    const mapped = resolveDirectoryAlias(normalized, candidate, existsDirectory)
    const owners = roots.filter(root => isWithin(root, mapped)).sort((left, right) => right.length - left.length)
    if (owners.length > 0) {
      const owner = owners[0]
      if (pathKey(mapped) === pathKey(owner) || isDirectoryLike(mapped, existsDirectory)) return path.resolve(mapped)
      return path.resolve(owner)
    }
  }
  for (const candidate of candidates) {
    const mapped = resolveDirectoryAlias(normalized, candidate, existsDirectory)
    const matches = matchingMissingRoot(mapped, roots)
    if (matches.length === 1) return matches[0]
  }
  return null
}

function isDirectoryLike(candidate, existsDirectory) {
  try { return existsDirectory(candidate) === true } catch { return false }
}

/**
 * Resolve every observed session and return the next durable record set.
 * `directories[id]` is the effective directory (or null when unowned).
 */
export function recordSessionDirectories({ state, sessions = [], workspaces = [], existsDirectory = () => false, now = () => new Date().toISOString() }) {
  const next = normalizeDirectoryState(state)
  const directories = {}
  let changed = false
  for (const session of sessions) {
    const id = session?.sessionId ?? session?.id
    if (typeof id !== 'string' || id.length === 0) continue
    const resolved = resolveSessionDirectory({ state: next, session: { id, cwd: session.cwd }, workspaces, existsDirectory })
    directories[id] = resolved
    if (resolved === null) continue
    const existing = next.sessions[id]
    if (existing === undefined || pathKey(existing.path) !== pathKey(resolved)) {
      next.sessions[id] = { path: path.resolve(resolved), updatedAt: now() }
      changed = true
    }
  }
  return { state: next, directories, changed }
}

/**
 * Rebind one root. Only plugin state changes: persisted mappings under the old
 * root are rebased, missing targets fall back to the new root, and an alias is
 * recorded for sessions rediscovered later. DSH session artifacts are never
 * opened or modified here.
 */
export function remapSessionDirectories({ state, sessions = [], oldRoot, newRoot, existsDirectory = () => false, now = () => new Date().toISOString() }) {
  const previous = normalizeDirectoryState(state)
  const next = normalizeDirectoryState(previous)
  const oldAbs = path.resolve(oldRoot)
  const newAbs = path.resolve(newRoot)
  const stamp = now()
  if (pathKey(oldAbs) !== pathKey(newAbs)) {
    next.aliases = [{ from: oldAbs, to: newAbs, updatedAt: stamp }, ...next.aliases
      .filter(alias => !(pathKey(alias.from) === pathKey(oldAbs) && pathKey(alias.to) === pathKey(newAbs)))]
  }
  const changedIds = []
  const mapCandidate = candidate => {
    if (typeof candidate !== 'string' || candidate.length === 0) return null
    if (isWithin(oldAbs, candidate)) {
      const expected = rebasePath(oldAbs, newAbs, candidate)
      if (expected === null) return null
      return pathKey(expected) === pathKey(newAbs) || isDirectoryLike(expected, existsDirectory) ? path.resolve(expected) : newAbs
    }
    const mapped = resolveDirectoryAlias(next, candidate, existsDirectory)
    if (!isWithin(newAbs, mapped)) return null
    return pathKey(mapped) === pathKey(newAbs) || isDirectoryLike(mapped, existsDirectory) ? path.resolve(mapped) : newAbs
  }
  const assign = (id, target) => {
    if (target === null) return
    const before = next.sessions[id]?.path
    if (before !== undefined && pathKey(before) === pathKey(target)) return
    next.sessions[id] = { path: path.resolve(target), updatedAt: stamp }
    changedIds.push(id)
  }
  const handled = new Set()
  for (const session of sessions) {
    const id = session?.sessionId ?? session?.id
    if (typeof id !== 'string' || id.length === 0) continue
    handled.add(id)
    const recorded = next.sessions[id]?.path
    let target = null
    for (const candidate of [recorded, session.cwd]) {
      if (typeof candidate !== 'string') continue
      target = mapCandidate(candidate)
      if (target !== null) break
    }
    assign(id, target)
  }
  for (const [id, record] of Object.entries(previous.sessions)) {
    if (handled.has(id)) continue
    assign(id, mapCandidate(record.path))
  }
  return { state: next, changedIds, changed: changedIds.length > 0 || pathKey(oldAbs) !== pathKey(newAbs) }
}
