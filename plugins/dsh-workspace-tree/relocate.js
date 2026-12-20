/**
 * Pure relocation planning for workspace-tree. No filesystem writes happen
 * here; callers validate directories and persist only after reviewing a plan.
 */
import path from 'node:path'

export function pathKey(value) {
  return path.resolve(value).replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
}

/** True only for exact child paths, never for a sibling sharing a name prefix. */
export function isWithin(root, candidate) {
  const base = pathKey(root)
  const target = pathKey(candidate)
  return target === base || target.startsWith(base + '\\')
}

export function rebasePath(oldRoot, newRoot, original) {
  if (!isWithin(oldRoot, original)) return null
  const rel = path.relative(path.resolve(oldRoot), path.resolve(original))
  return rel.length === 0 ? path.resolve(newRoot) : path.resolve(newRoot, rel)
}

/** Compare path segments from the deepest end; return count of equal trailing segments. */
export function suffixMatchCount(oldPath, candidate) {
  const a = path.resolve(oldPath).split(/[\\/]+/).filter(Boolean).reverse()
  const b = path.resolve(candidate).split(/[\\/]+/).filter(Boolean).reverse()
  let n = 0
  while (n < a.length && n < b.length && a[n].toLowerCase() === b[n].toLowerCase()) n += 1
  return n
}

/**
 * A selected directory can replace an old bound root when its trailing path
 * segments match the old root from the deepest level upward. Equal-length
 * basename matches are accepted; a candidate with only a common drive letter
 * is not a match.
 */
export function matchesRelocatedRoot(oldRoot, selected) {
  const oldBase = path.basename(path.resolve(oldRoot)).toLowerCase()
  const newBase = path.basename(path.resolve(selected)).toLowerCase()
  return oldBase.length > 0 && oldBase === newBase && suffixMatchCount(oldRoot, selected) >= 1
}

/**
 * Build a non-destructive plan. Sessions inside the old root are rebased to
 * the same relative directory under the new root when it exists; otherwise
 * they fall back to the new workspace root. Sessions outside are untouched.
 */
export function planRootRelocation({ workspaces, workspaceId, oldRoot, newRoot, exists = () => false, sessions = [] }) {
  const workspace = workspaces.find(item => item.id === workspaceId)
  if (workspace === undefined) throw new Error('工作区不存在')
  const oldAbs = path.resolve(oldRoot)
  const newAbs = path.resolve(newRoot)
  const bound = workspace.directories?.some(entry => pathKey(entry.path) === pathKey(oldAbs))
  if (!bound) throw new Error('旧目录没有绑定到该工作区')
  if (!matchesRelocatedRoot(oldAbs, newAbs)) throw new Error('所选目录末级名称与旧目录不一致')
  const sessionsPlan = sessions.filter(item => typeof item.cwd === 'string' && isWithin(oldAbs, item.cwd)).map(item => {
    const expected = rebasePath(oldAbs, newAbs, item.cwd)
    const matched = expected !== null && (pathKey(expected) === pathKey(newAbs) || exists(expected))
    return { sessionId: item.id, from: item.cwd, to: matched ? expected : newAbs, exact: matched }
  })
  return { workspaceId, oldRoot: oldAbs, newRoot: newAbs, sessions: sessionsPlan }
}

/**
 * Detect the common "DSH_HOME was moved" case without guessing arbitrary
 * filesystem locations. A missing bound directory is a candidate only when a
 * directory with the same basename exists directly under the current
 * DSH_HOME. Ambiguous or already-bound candidates are left for manual
 * relocation.
 */
export function planHomeRelocations({ workspaces = [], home, existsDirectory = () => false }) {
  if (typeof home !== 'string' || home.trim().length === 0) return []
  const homeAbs = path.resolve(home)
  const bound = new Set()
  const candidates = []
  for (const workspace of workspaces) {
    for (const entry of workspace.directories ?? []) bound.add(pathKey(entry.path))
  }
  for (const workspace of workspaces) {
    for (const entry of workspace.directories ?? []) {
      const oldAbs = path.resolve(entry.path)
      if (existsDirectory(oldAbs)) continue
      const name = path.basename(oldAbs)
      if (name.length === 0 || name === '.' || name === '..') continue
      const newAbs = path.join(homeAbs, name)
      if (pathKey(oldAbs) === pathKey(newAbs) || bound.has(pathKey(newAbs))) continue
      if (!existsDirectory(newAbs) || !matchesRelocatedRoot(oldAbs, newAbs)) continue
      candidates.push({ workspaceId: workspace.id, title: workspace.title, oldRoot: oldAbs, newRoot: newAbs })
    }
  }
  const counts = new Map()
  for (const item of candidates) {
    const key = pathKey(item.newRoot)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return candidates.filter(item => counts.get(pathKey(item.newRoot)) === 1)
}

/** Session-only relocation target; callers require an idle closed session. */
export function planSessionRelocation({ session, newDirectory }) {
  if (session.running === true) throw new Error('会话正在运行，请先停止再更换目录')
  if (typeof newDirectory !== 'string' || !path.isAbsolute(newDirectory)) throw new Error('请选择有效的目标文件夹')
  return { sessionId: session.id, from: session.cwd ?? null, to: path.resolve(newDirectory) }
}

/** Compute missing bindings without mutating the persisted workspace records. */
export function missingDirectories(workspaces, existsDirectory = () => false) {
  const missing = []
  for (const workspace of workspaces) {
    for (const entry of workspace.directories ?? []) {
      if (!existsDirectory(entry.path)) missing.push({ workspaceId: workspace.id, title: workspace.title, path: entry.path })
    }
  }
  return missing
}

/**
 * Sessions that belong to a workspace's bound directories. Used to preview
 * destructive cleanup; never returns sessions from other workspaces.
 */
export function sessionsBoundToWorkspace(workspaces, workspaceId, sessions) {
  const workspace = workspaces.find(item => item.id === workspaceId)
  if (workspace === undefined) return []
  const roots = (workspace.directories ?? []).map(entry => entry.path)
  return sessions.filter(session => typeof session.cwd === 'string' && roots.some(root => isWithin(root, session.cwd)))
}
