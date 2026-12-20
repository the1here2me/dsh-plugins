/**
 * Offline session header relocation primitives. These functions operate on
 * buffers only; the caller must ensure DSH is closed and take a backup before
 * publishing any rewritten artifact. Event frames stay byte-for-byte intact.
 */
import path from 'node:path'
import zlib from 'node:zlib'
import fs from 'node:fs'

const MAGIC = 0xfd2fb528

/** Same readable, bounded project-directory convention as DSH's JSONL backend. */
export function projectKey(cwd) {
  if (cwd.length === 0) throw new Error('cannot encode an empty project path')
  let readable = ''
  let separatorRun = false
  for (let i = 0; i < cwd.length; i++) {
    const ch = String.fromCharCode(cwd.charCodeAt(i))
    if (ch === '/' || ch === '\\' || ch === ':') {
      if (!separatorRun) readable += '-'
      separatorRun = true
    } else if (ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch)) {
      readable += ch
      separatorRun = false
    } else {
      readable += '~' + cwd.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')
      separatorRun = false
    }
  }
  const slug = readable.replace(/^-+/, '') || 'root'
  return `--${slug.slice(0, 251)}--`
}

export function encodeSessionSegment(id) {
  if (id.length === 0) throw new Error('cannot encode an empty session id')
  if (id === '.') return '~002E'
  if (id === '..') return '~002E~002E'
  let out = ''
  for (let i = 0; i < id.length; i++) {
    const ch = String.fromCharCode(id.charCodeAt(i))
    out += ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch) ? ch : '~' + id.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')
  }
  return out
}

export function targetSessionDirectory(sessionsRoot, cwd, id) {
  return path.join(sessionsRoot, projectKey(cwd), encodeSessionSegment(id))
}

/** Structural frame scan without decompressing payloads. */
export function scanZstdFrames(buffer) {
  const frames = []
  let offset = 0
  while (offset < buffer.length) {
    const start = offset
    if (buffer.length - offset < 5 || buffer.readUInt32LE(offset) !== MAGIC) throw new Error('invalid or torn Zstandard session frame')
    offset += 4
    const descriptor = buffer.readUInt8(offset++)
    if ((descriptor & 0x18) !== 0) throw new Error('invalid Zstandard frame header')
    const contentSizeFlag = descriptor >>> 6
    const singleSegment = (descriptor & 0x20) !== 0
    const checksum = (descriptor & 0x04) !== 0
    const dictionaryFlag = descriptor & 0x03
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag
    const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag
    offset += (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes
    if (offset > buffer.length) throw new Error('torn Zstandard session frame header')
    for (;;) {
      if (buffer.length - offset < 3) throw new Error('torn Zstandard session frame block')
      const header = buffer.readUIntLE(offset, 3)
      offset += 3
      const last = (header & 1) !== 0
      const type = (header >>> 1) & 0x03
      const size = header >>> 3
      if (type === 3) throw new Error('invalid Zstandard block type')
      offset += type === 1 ? 1 : size
      if (offset > buffer.length) throw new Error('torn Zstandard session block payload')
      if (last) break
    }
    if (checksum) offset += 4
    if (offset > buffer.length) throw new Error('torn Zstandard session checksum')
    frames.push({ start, end: offset })
  }
  if (frames.length === 0) throw new Error('empty session artifact')
  return frames
}

/**
 * Rewrite only the independently decodable header frame. Every event frame is
 * preserved unchanged; the header's id/version/other fields are validated.
 */
export function rewriteSessionHeaderFrame(buffer, newCwd) {
  if (typeof newCwd !== 'string' || !path.isAbsolute(newCwd)) throw new Error('new cwd must be absolute')
  const frames = scanZstdFrames(buffer)
  const first = buffer.subarray(frames[0].start, frames[0].end)
  const plain = zlib.zstdDecompressSync(first)
  if (plain.length === 0 || plain.at(-1) !== 0x0a || plain.indexOf(0x0a) !== plain.length - 1) throw new Error('first frame is not exactly one session header line')
  let header
  try { header = JSON.parse(plain.subarray(0, -1).toString('utf8')) } catch { throw new Error('invalid session header JSON') }
  if (header?.type !== 'session' || header.version !== 4 || typeof header.id !== 'string' || header.id.length === 0 || typeof header.cwd !== 'string' || !path.isAbsolute(header.cwd)) throw new Error('unsupported or invalid session header')
  const updated = { ...header, cwd: path.resolve(newCwd) }
  const frame = zlib.zstdCompressSync(Buffer.from(JSON.stringify(updated) + '\n', 'utf8'), { params: { [zlib.constants.ZSTD_c_checksumFlag]: 1 } })
  return Buffer.concat([frame, buffer.subarray(frames[0].end)])
}

function contained(root, candidate) {
  const rel = path.relative(path.resolve(root), path.resolve(candidate))
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
}

/**
 * Offline single-session transaction for synthetic or backed-up real data.
 * The caller runs this only while DSH is closed. A full backup is written
 * before mutation; on failure the original session directory is restored.
 */
export function migrateSessionDirectory({ sessionsRoot, sessionId, fromCwd, toCwd, backupRoot }) {
  if (![sessionsRoot, backupRoot, fromCwd, toCwd].every(value => typeof value === 'string' && path.isAbsolute(value))) throw new Error('migration paths must be absolute')
  if (sessionId.length === 0) throw new Error('missing session id')
  const fromDir = targetSessionDirectory(sessionsRoot, fromCwd, sessionId)
  const toDir = targetSessionDirectory(sessionsRoot, toCwd, sessionId)
  for (const directory of [fromDir, toDir]) if (!contained(sessionsRoot, directory)) throw new Error('session directory escapes sessions root')
  if (path.resolve(fromDir) === path.resolve(toDir)) throw new Error('session already targets this directory')
  if (!fs.existsSync(fromDir) || !fs.statSync(fromDir).isDirectory()) throw new Error('source session directory not found')
  if (fs.existsSync(toDir)) throw new Error('target session directory already exists')
  const artifactName = 'session.v4.jsonl.zstd'
  const artifact = path.join(fromDir, artifactName)
  if (!fs.existsSync(artifact)) throw new Error('source session artifact not found')
  const rewritten = rewriteSessionHeaderFrame(fs.readFileSync(artifact), toCwd)
  const backupDir = path.join(backupRoot, encodeSessionSegment(sessionId))
  if (!contained(backupRoot, backupDir)) throw new Error('invalid backup target')
  if (fs.existsSync(backupDir)) throw new Error('backup directory already exists')
  fs.mkdirSync(backupDir, { recursive: true })
  fs.cpSync(fromDir, backupDir, { recursive: true, errorOnExist: true })
  const temp = artifact + '.relocate.tmp'
  let moved = false
  try {
    fs.writeFileSync(temp, rewritten)
    fs.renameSync(temp, artifact)
    fs.mkdirSync(path.dirname(toDir), { recursive: true })
    fs.renameSync(fromDir, toDir)
    moved = true
    const oldProjectParent = path.dirname(fromDir)
    try { if (fs.readdirSync(oldProjectParent).length === 0) fs.rmdirSync(oldProjectParent) } catch { /* best effort cleanup */ }
    return { sessionId, fromDir, toDir, backupDir, headerRewritten: true }
  } catch (error) {
    try { fs.copyFileSync(path.join(backupDir, artifactName), artifact) } catch { /* original backup remains */ }
    try { fs.rmSync(temp, { force: true }) } catch { /* ignore */ }
    if (moved && fs.existsSync(toDir) && !fs.existsSync(fromDir)) {
      try { fs.mkdirSync(path.dirname(fromDir), { recursive: true }); fs.renameSync(toDir, fromDir) } catch { /* backup remains for manual recovery */ }
    }
    throw new Error(`会话迁移失败，已保留备份：${error instanceof Error ? error.message : String(error)}`)
  }
}

function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
}

function restoreDirectory(moved) {
  for (const item of [...moved].reverse()) {
    try {
      if (fs.existsSync(item.toDir) && !fs.existsSync(item.fromDir)) {
        fs.mkdirSync(path.dirname(item.fromDir), { recursive: true })
        fs.renameSync(item.toDir, item.fromDir)
      }
      const backup = path.join(item.backupDir, 'session.v4.jsonl.zstd')
      if (fs.existsSync(backup)) fs.copyFileSync(backup, path.join(item.fromDir, 'session.v4.jsonl.zstd'))
    } catch { /* Backup is retained for manual recovery. */ }
  }
}

/**
 * Apply all durable relocation jobs. Must run in a separate process while DSH
 * is closed. Successful jobs leave the queue only after every session and
 * workspace record has been updated. A failed job rolls back its moved dirs.
 */
export function applyPendingRelocations({ home, now = () => new Date().toISOString() }) {
  const stateDir = path.join(home, 'workspace-tree')
  const queueFile = path.join(stateDir, 'pending-relocations.json')
  const workspacesFile = path.join(stateDir, 'workspaces.json')
  const sessionsRoot = path.join(home, 'sessions')
  let queue = []
  try { queue = JSON.parse(fs.readFileSync(queueFile, 'utf8')) } catch { queue = [] }
  if (!Array.isArray(queue) || queue.length === 0) return { applied: [], remaining: 0 }
  const stamp = now().replace(/[^0-9]/g, '')
  const backupRoot = path.join(stateDir, 'backups', `relocation-${stamp}`)
  fs.mkdirSync(backupRoot, { recursive: true })
  if (fs.existsSync(workspacesFile)) fs.copyFileSync(workspacesFile, path.join(backupRoot, 'workspaces.json'))
  fs.copyFileSync(queueFile, path.join(backupRoot, 'pending-relocations.json'))
  const applied = []
  let remaining = queue.slice()
  for (const job of queue) {
    const moved = []
    try {
      const jobBackup = path.join(backupRoot, encodeSessionSegment(job.id))
      const jobApplied = []
      for (const item of job.sessions ?? []) {
        if (typeof item.fromCwd !== 'string') throw new Error('session without source cwd requires manual relocation')
        const result = migrateSessionDirectory({ sessionsRoot, sessionId: item.sessionId, fromCwd: item.fromCwd, toCwd: item.toCwd, backupRoot: jobBackup })
        moved.push(result)
        jobApplied.push({ sessionId: item.sessionId })
      }
      if (Array.isArray(job.workspaceUpdates) && job.workspaceUpdates.length > 0) {
        let workspaces
        try { workspaces = JSON.parse(fs.readFileSync(workspacesFile, 'utf8')) } catch { throw new Error('workspace record unreadable') }
        if (!Array.isArray(workspaces)) throw new Error('workspace record invalid')
        for (const update of job.workspaceUpdates) {
          const workspace = workspaces.find(item => item.id === update.workspaceId)
          if (workspace === undefined) throw new Error('workspace not found')
          const entry = (workspace.directories ?? []).find(item => path.resolve(item.path) === path.resolve(update.fromRoot))
          if (entry === undefined) throw new Error('old root is not bound')
          entry.path = path.resolve(update.toRoot)
        }
        writeJsonAtomic(workspacesFile, workspaces)
      }
      applied.push({ id: job.id, sessions: jobApplied })
      remaining = remaining.filter(item => item.id !== job.id)
      writeJsonAtomic(queueFile, remaining)
    } catch (error) {
      restoreDirectory(moved)
      const historyFile = path.join(stateDir, 'relocation-history.json')
      let history = []
      try { history = JSON.parse(fs.readFileSync(historyFile, 'utf8')) } catch { history = [] }
      history.push({ id: job.id, status: 'failed', at: now(), error: error instanceof Error ? error.message : String(error), backupRoot })
      writeJsonAtomic(historyFile, history)
      throw new Error(`迁移任务 ${job.id} 失败，已回滚：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const historyFile = path.join(stateDir, 'relocation-history.json')
  let history = []
  try { history = JSON.parse(fs.readFileSync(historyFile, 'utf8')) } catch { history = [] }
  history.push({ status: 'completed', at: now(), backupRoot, applied })
  writeJsonAtomic(historyFile, history)
  return { applied, remaining: 0, backupRoot }
}
