import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  apply,
  createFolder,
  deleteEmptyFolder,
  deleteSessionById,
  isInsideRoot,
  listDirectoryEntries,
  normalizeForCompare,
  owningProject,
  validateFolderName,
  __testing,
} from '../index.js'

const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const patchText = fs.readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
assert.ok(patchText.includes(`name: '${manifest.name}'`), 'bundle patch row must reference this package name')
assert.equal(manifest.private, undefined)
assert.ok(!patchText.includes('rulesRoot'))

const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-workspace-tree-test-'))
const previousHome = process.env.DSH_HOME
try {
  process.env.DSH_HOME = sandbox
  const root = path.join(sandbox, 'project')
  const empty = path.join(root, 'empty')
  const nested = path.join(root, 'src', 'nested')
  fs.mkdirSync(empty, { recursive: true })
  fs.mkdirSync(nested, { recursive: true })
  fs.writeFileSync(path.join(root, 'README.md'), '# demo\n', 'utf8')
  fs.writeFileSync(path.join(root, '.hidden'), 'x', 'utf8')
  fs.writeFileSync(path.join(nested, 'a.txt'), 'a', 'utf8')
  const outside = path.join(sandbox, 'outside')
  fs.mkdirSync(outside, { recursive: true })

  // Path helpers.
  assert.equal(isInsideRoot(root, root), true)
  assert.equal(isInsideRoot(root, nested), true)
  assert.equal(isInsideRoot(root, outside), false)
  assert.equal(isInsideRoot(root, path.join(root, '..', 'outside')), false)
  assert.equal(normalizeForCompare(` ${root} `).length > 0, true)
  const projects = [{ id: 'w1', path: root, title: 'Demo' }]
  assert.equal(owningProject(projects, nested)?.id, 'w1')
  assert.equal(owningProject(projects, outside), undefined)

  // All direct entries, including hidden files; folders sort before files.
  const listed = listDirectoryEntries(root)
  assert.deepEqual(listed.map(entry => entry.name), ['empty', 'src', '.hidden', 'README.md'])
  assert.equal(listed[0].type, 'dir')
  assert.equal(listed.find(entry => entry.name === '.hidden')?.type, 'file')
  assert.equal(listed.some(entry => entry.name === '.git'), false)

  const registry = {
    list: () => projects,
  }
  const ctx = {
    get(key) {
      return key === 'workspaceRegistry' ? registry : undefined
    },
  }

  // Folder name validation.
  assert.equal(validateFolderName('新建文件夹'), '新建文件夹')
  assert.equal(validateFolderName('  docs  '), 'docs')
  for (const invalid of ['', '   ', '.', '..', 'a/b', 'a\\b', 'a:b', 'a*b', 'a?b', 'name.', 'CON', 'nul.txt']) {
    assert.throws(() => validateFolderName(invalid), /名称|保留名/, `should reject ${JSON.stringify(invalid)}`)
  }

  // Create only direct children inside a bound project.
  const created = createFolder(ctx, nested, '新建文件夹')
  assert.equal(fs.existsSync(created.path), true)
  assert.equal(fs.statSync(created.path).isDirectory(), true)
  assert.throws(() => createFolder(ctx, nested, '新建文件夹'), /已存在/)
  assert.throws(() => createFolder(ctx, outside, 'x'), /不在任何/)
  assert.throws(() => createFolder(ctx, root, '../escape'), /名称/)

  // Delete only empty directories below the bound root.
  const removable = createFolder(ctx, nested, 'to-delete')
  fs.writeFileSync(path.join(nested, 'blocker'), 'x', 'utf8')
  assert.throws(() => deleteEmptyFolder(ctx, nested), /不是空的/)
  assert.equal(fs.existsSync(nested), true)
  fs.rmSync(path.join(nested, 'blocker'))
  assert.deepEqual(deleteEmptyFolder(ctx, removable.path), { ok: true, path: removable.path })
  assert.equal(fs.existsSync(removable.path), false)
  assert.throws(() => deleteEmptyFolder(ctx, root), /根目录不能删除/)
  assert.throws(() => deleteEmptyFolder(ctx, outside), /不在任何/)

  // Session summaries expose title/cwd/status to the browser tree.
  const sessionController = {
    async list() {
      return {
        items: [
          {
            sessionId: 'session-a', cwd: nested, updatedAt: 42, running: false, agentAvailable: false, blank: false,
            projections: { kind: 'cached', asOfSeq: 3, values: { title: 'Alpha' } },
          },
          {
            sessionId: 'session-b', cwd: root, updatedAt: 7, running: true, agentAvailable: true, blank: true,
            projections: { kind: 'sequenced', asOfSeq: 0, values: {} },
          },
          {
            sessionId: 'session-child', cwd: nested, updatedAt: 99, origin: 'subagent', parentSessionId: 'session-a',
            running: false, agentAvailable: false, blank: false,
            projections: { kind: 'sequenced', asOfSeq: 1, values: { title: 'Subagent work' } },
          },
          {
            sessionId: 'session-side', cwd: root, updatedAt: 98, origin: 'side',
            running: false, agentAvailable: false, blank: false,
            projections: { kind: 'sequenced', asOfSeq: 1, values: { title: 'Side work' } },
          },
        ],
      }
    },
  }
  ctx.get = key => key === 'workspaceRegistry' ? registry : key === 'sessionController' ? sessionController : undefined
  const views = await __testing.sessionViews(ctx)
  assert.deepEqual(views.map(item => item.id), ['session-a', 'session-b'], 'subagent and side sessions are not independent workspace sessions')
  assert.deepEqual(views[0], {
    id: 'session-a', title: 'Alpha', cwd: nested, updatedAt: 42, running: false,
    agentAvailable: false, blank: false, origin: null, parentSessionId: null, archived: false, missingDirectory: false,
  })
  assert.equal(views[1].title, null)
  assert.equal(views[1].running, true)

  // Permanently delete an idle persisted session, even when DSH still keeps
  // an idle in-memory Agent; refuse running sessions.
  const sessionsRoot = path.join(sandbox, 'sessions')
  const projectDir = path.join(sessionsRoot, '--project--')
  const sessionDir = path.join(projectDir, 'session-delete-me')
  fs.mkdirSync(sessionDir, { recursive: true })
  const artifact = path.join(sessionDir, 'session.v4.jsonl.zstd')
  fs.writeFileSync(artifact, 'fake persisted session', 'utf8')
  fs.writeFileSync(path.join(sessionDir, 'other-generation'), 'x', 'utf8')
  const projectionDir = path.join(sandbox, 'storages', 'session_projcache', 'sessions')
  fs.mkdirSync(projectionDir, { recursive: true })
  const projectionFile = path.join(projectionDir, 'session-delete-me.json')
  fs.writeFileSync(projectionFile, '{"record":"cached metadata"}', 'utf8')
  fs.writeFileSync(path.join(projectionDir, 'session-keep.json'), '{"record":"unrelated"}', 'utf8')
  let detached = null
  const liveProjects = [{ id: 'w1', path: root, title: 'Demo', sessionIds: ['session-delete-me'], async detachSession(id) { detached = id } }]
  let summaryState = { running: false, agentAvailable: false }
  ctx.get = key => {
    if (key === 'workspaceRegistry') return { list: () => liveProjects }
    if (key === 'sessionController') return { list: async () => ({ items: [{ sessionId: 'session-delete-me', ...summaryState }] }) }
    if (key === 'sessionPersistence') return { list: async () => [{ header: { id: 'session-delete-me' }, location: { kind: 'jsonl', path: artifact } }] }
    return undefined
  }
  await assert.rejects(() => deleteSessionById(ctx, 'session-missing'), /不存在/)
  summaryState = { running: true, agentAvailable: false }
  await assert.rejects(() => deleteSessionById(ctx, 'session-delete-me'), /正在运行/)
  assert.equal(fs.existsSync(artifact), true)
  summaryState = { running: false, agentAvailable: true }
  assert.deepEqual(await deleteSessionById(ctx, 'session-delete-me'), { deleted: 'session-delete-me', projectionCacheRemoved: true })
  assert.equal(fs.existsSync(sessionDir), false)
  assert.equal(fs.existsSync(projectionFile), false, 'projection cache of the deleted session is removed')
  assert.equal(fs.existsSync(path.join(projectionDir, 'session-keep.json')), true, 'other sessions keep their cache')
  assert.equal(__testing.removeSessionProjectionCache('../session-keep'), false)
  assert.equal(detached, 'session-delete-me')
  assert.equal(__testing.readDeletedSessionIds().has('session-delete-me'), true)
  fs.writeFileSync(projectionFile, '{"record":"rewritten by live ghost"}', 'utf8')
  assert.deepEqual(await __testing.sessionViews(ctx), [], 'in-memory ghost stays hidden from the tree')
  assert.equal(fs.existsSync(projectionFile), false, 'a live ghost cache rewritten after deletion is cleared again on refresh')
  // After a Host restart the live ghost is gone; the now-unobserved tombstone is pruned.
  const listBeforePrune = async () => ({ items: [] })
  ctx.get = key => key === 'sessionController' ? { list: listBeforePrune } : undefined
  assert.deepEqual(await __testing.sessionViews(ctx), [])
  assert.equal(__testing.readDeletedSessionIds().has('session-delete-me'), false)

  // Two-level workspaces: custom top-level name, multiple bound directories below it.
  let nextWorkspace = 0
  const fakeRegistry = new Map()
  fs.rmSync(path.join(sandbox, 'workspace-tree', 'workspaces.json'), { force: true })
  const fakeWorkspaces = {
    list: () => [...fakeRegistry.values()],
    get: id => fakeRegistry.get(id),
    async create(dir, title) {
      const existing = [...fakeRegistry.values()].find(item => normalizeForCompare(item.path) === normalizeForCompare(dir))
      if (existing !== undefined) return existing
      const workspace = {
        id: `w-${++nextWorkspace}`, path: path.resolve(dir), title: title ?? path.basename(dir),
        createdAt: 'now', updatedAt: 'now', sessionIds: [],
        async setTitle(value) { this.title = value },
      }
      fakeRegistry.set(workspace.id, workspace)
      return workspace
    },
    async delete(id) { return fakeRegistry.delete(id) },
  }
  fakeRegistry.set('legacy-1', {
    id: 'legacy-1', path: outside, title: '旧工作区', createdAt: 'now', updatedAt: 'now', sessionIds: [],
  })
  ctx.get = key => key === 'workspaceRegistry' ? fakeWorkspaces : undefined

  // A legacy one-directory DSH registration migrates to a top-level workspace with one second-level directory.
  const named = __testing.createPendingWorkspace(ctx, '我的学习项目')
  assert.match(named.id, /^pending-/)
  assert.deepEqual(named.directories, [])
  assert.throws(() => __testing.createPendingWorkspace(ctx, '   '), /名称不能为空/)
  let workspaceList = __testing.workspaceViews(ctx)
  assert.equal(workspaceList.length, 2)
  assert.ok(workspaceList.some(item => item.title === '旧工作区' && item.directories.length === 1 && item.directories[0].path === outside), JSON.stringify(workspaceList))
  assert.equal((await __testing.renameWorkspace(ctx, named.id, '中文项目名')).title, '中文项目名')
  assert.equal(__testing.readWorkspaces(ctx).find(item => item.id === named.id).title, '中文项目名')
  await assert.rejects(() => __testing.bindPendingWorkspace(ctx, named.id, path.join(sandbox, 'does-not-exist')), /存在的绝对目录/)
  assert.equal(__testing.readWorkspaces(ctx).find(item => item.id === named.id).directories.length, 0, 'a failed bind keeps the named workspace')

  // A workspace can hold several bound directories and keeps its custom Chinese title.
  const first = await __testing.bindPendingWorkspace(ctx, named.id, root)
  assert.equal(first.workspace.title, '中文项目名')
  assert.equal(first.directory.path, path.resolve(root))
  const second = await __testing.bindPendingWorkspace(ctx, named.id, nested)
  assert.equal(second.workspace.directories.length, 2)
  assert.deepEqual(second.workspace.directories.map(item => item.path), [path.resolve(root), path.resolve(nested)])
  workspaceList = __testing.workspaceViews(ctx)
  assert.equal(workspaceList.find(item => item.id === named.id).directories.length, 2)
  assert.equal(fakeRegistry.size, 3, 'each bound directory has its real DSH registration for sessions')
  const roots = __testing.projects(ctx)
  assert.deepEqual(roots.filter(item => item.workspaceId === named.id).map(item => item.path), [path.resolve(root), path.resolve(nested)])
  await assert.rejects(() => __testing.bindPendingWorkspace(ctx, named.id, root), /已经绑定到当前工作区/)
  const other = __testing.createPendingWorkspace(ctx, '另一个工作区')
  await assert.rejects(() => __testing.bindPendingWorkspace(ctx, other.id, nested), /已经绑定到工作区「中文项目名」/)
  assert.equal(__testing.readWorkspaces(ctx).find(item => item.id === other.id).directories.length, 0)

  // Directory unbind removes only the link; DSH registrations, files, and sessions stay.
  assert.equal(await __testing.removeDirectoryFromWorkspace(ctx, named.id, nested), true)
  assert.deepEqual(__testing.workspaceViews(ctx).find(item => item.id === named.id).directories.map(item => item.path), [path.resolve(root)])
  assert.equal(fakeRegistry.size, 2, 'the unbound directory registration is pruned while the still-bound one stays')
  assert.equal(fs.existsSync(nested), true, 'unbinding never deletes the directory')
  assert.equal(await __testing.removeDirectoryFromWorkspace(ctx, named.id, nested), false)
  assert.equal(await __testing.removeWorkspace(ctx, named.id), true)
  assert.equal(__testing.workspaceViews(ctx).some(item => item.id === named.id), false)
  assert.equal(fakeRegistry.size, 1, 'removing the top-level workspace prunes its unbound directory registrations; legacy one stays')
  assert.equal(await __testing.removeWorkspace(ctx, other.id), true)
  assert.equal(__testing.workspaceViews(ctx).length, 1)

  // A bad persistence location (not a per-session directory) never gets removed.
  const unsafeDir = path.join(sessionsRoot, '--project--')
  const unsafeArtifact = path.join(unsafeDir, 'shared.jsonl')
  fs.writeFileSync(unsafeArtifact, 'keep', 'utf8')
  ctx.get = key => {
    if (key === 'workspaceRegistry') return { list: () => [] }
    if (key === 'sessionController') return { list: async () => ({ items: [{ sessionId: 'session-x', running: false, agentAvailable: false }] }) }
    if (key === 'sessionPersistence') return { list: async () => [{ header: { id: 'session-x' }, location: { kind: 'jsonl', path: unsafeArtifact } }] }
    return undefined
  }
  await assert.rejects(() => deleteSessionById(ctx, 'session-x'), /目录校验失败/)
  assert.equal(fs.existsSync(unsafeArtifact), true)

  // Host route registration uses the bundle's authenticated prefix.
  let route = null
  const applied = {
    get() { return undefined },
    logger: { warn() {} },
    effect(callback) { return callback() },
    webServer: { register(value) { route = value; return () => {} } },
  }
  apply(applied)
  assert.equal(route.kind, 'prefix')
  assert.equal(route.path, '/__dsh-workspace-tree')
  assert.equal(typeof route.handler, 'function')
  assert.equal(manifest.version, '1.3.28')
  const clientSource = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(clientSource, /clearSession: \(\) => \{[\s\S]*?ctx\.uiWorkspace\.clearMain\(\)/)
  assert.match(clientSource, /host\.clearSession\(\)/)
  assert.doesNotMatch(clientSource, /else host\.startSession\(\)/)
  assert.match(clientSource, /window\.dispatchEvent\(new CustomEvent\('workspace-tree:session-open-request'/)
  assert.match(clientSource, /useLayoutEffect\(\(\) => \{\s*if \(!prefsLoaded \|\| activeId === null\) return/)
  assert.match(clientSource, /ctx\.contextMenus\.register\(/)
  assert.match(clientSource, /ctx\.contextMenus\.open\(target, point\)/)
  assert.match(clientSource, /kind: 'workspaceTree\.session'/)
  assert.match(clientSource, /kind: 'workspaceTree\.tab'/)
  assert.match(clientSource, /id: 'workspaceTree\.tab'/)
  assert.match(clientSource, /workspace-tree:menu-action/)
  assert.doesNotMatch(clientSource, /resolve: target => \{\s*const v = target\.value/)
  assert.match(clientSource, /\.wt-popover\{position:fixed;z-index:9990;/)
  assert.match(clientSource, /\.wt-tabs-restore\{position:fixed;z-index:10010;/)
  assert.match(clientSource, /hasOpenMenu: \(\) => ctx\.contextMenus\.active\.getSnapshot\(\) !== null/)
  assert.match(clientSource, /wt-popover-suppressed/)
  assert.doesNotMatch(clientSource, /ctx\.uiWorkspace\.startSession\s*=\s*startSessionProxy/)
  assert.match(clientSource, /String\(ctx\.uiWorkspace\.startSession\)\.includes\('startSessionProxy'\)/)
  assert.match(clientSource, /menuAction\('copy-directory-path', 'copyDirectoryPath'/)
  assert.match(clientSource, /await writeClipboard\(directoryPath\)/)
  assert.match(clientSource, /kind: 'workspaceTree\.file'/)
  assert.match(clientSource, /id: 'workspaceTree\.file', target: 'workspaceTree\.file'/)
  assert.match(clientSource, /menuAction\('copy-file-path', 'copyFilePath'/)
  assert.match(clientSource, /menuAction\('open-file-folder', 'openContainingFolder'/)
  assert.match(clientSource, /await writeClipboard\(filePath\)/)
  assert.match(clientSource, /if \(kind !== 'error'\) return/)
  assert.match(clientSource, /setTimeout\(\(\) => \{ setNotice\(null\); noticeTimer\.current = null \}, 6500\)/)
  assert.match(clientSource, /onContextMenu: event => openFileMenu\(event, entry\.path, entry\.name\)/)
  const hostSource = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  assert.match(hostSource, /sub === '\/file\/open-folder'/)
  assert.match(hostSource, /await openFolder\(ctx, path\.dirname\(fileAbs\)\)/)
  assert.match(hostSource, /if \(!stat\.isFile\(\)\) throw new Error\('要打开的路径不存在或不是文件'\)/)
  assert.match(clientSource, /\.wt-tab\{[^\n]*background:transparent;/)
  assert.match(clientSource, /\.wt-tab:hover\{[^\n]*background:color-mix\(in srgb,var\(--dsw-alias-label-primary\) 8%,var\(--dsw-alias-bg-base\)\)/)
  assert.match(clientSource, /\.wt-tab-active,\.wt-tab-active:hover\{[^\n]*background:color-mix\(in srgb,var\(--dsw-alias-label-primary\) 8%,var\(--dsw-alias-bg-base\)\)/)
  assert.match(clientSource, /\.wt-tab-active\.wt-tab-active-focused,\.wt-tab-active\.wt-tab-active-focused:hover\{[^\n]*background:color-mix\(in srgb,var\(--dsw-alias-state-business-primary\) 30%,transparent\)/)
  assert.match(clientSource, /\.wt-scroll\{[^\n]*overflow:auto;scrollbar-gutter:stable;/)
  assert.match(clientSource, /window\.addEventListener\('blur', onWindowBlur\)/)
  assert.doesNotMatch(clientSource, /composerFocused|composerHasFocus|syncComposer|wt-tab-active-input/)
  assert.match(clientSource, /const focusedActive = active && windowFocused/)
  assert.match(clientSource, /const \[windowFocused, setWindowFocused\] = useState\(true\)/)
  assert.equal(__testing.readTabsClosedAll(), false, 'closed-all defaults to false')
  __testing.writeTabsClosedAll(true)
  assert.equal(__testing.readTabsClosedAll(), true, 'closed-all survives a fresh read (Host restart)')
  __testing.writeTabsClosedAll(false)
  assert.equal(__testing.readTabsClosedAll(), false)
  assert.match(clientSource, /workspace-tree:session-new-request/)
  assert.match(clientSource, /getTabsClosedAll: async \(\) =>/)
  assert.match(clientSource, /setTabsClosedAll: async closed =>/)
  assert.match(clientSource, /if \(!prefsLoaded \|\| activeId === null\) return/)
  assert.match(clientSource, /if \(closedAllRef\.current\)[\s\S]*?host\.clearSession\(\)/)
  assert.match(clientSource, /if \(!hasVisible\) persistClosedAll\(true\)/)
  assert.match(fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8'), /sub === '\/tabs\/closed-all'/)
  assert.match(fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8'), /removeSessionProjectionCache\(sessionId\)/)
  assert.match(clientSource, /const showPopover = useCallback\(\(event, path, title, pinned = false, workspaceId = null\) => \{\s*if \(nativeMenuOpenRef\.current\) return/)
  assert.match(clientSource, /action === 'new-session'\) \{ setPopover\(null\); void createSession\(p\.path\)/)
  assert.match(clientSource, /if \(nativeMenuOpenRef\.current\) return/)
  assert.match(clientSource, /\.wt-popover-suppressed\{z-index:1099;pointer-events:none\}/)
  assert.match(clientSource, /--dsw-menu-surface-fill/)
  assert.match(clientSource, /--dsw-elevation-prominent/)
  const { matchesRelocatedRoot, planRootRelocation, planSessionRelocation, rebasePath, isWithin, missingDirectories, sessionsBoundToWorkspace } = await import('../relocate.js')
  const oldRoot = 'D:\\Work\\A'
  const newRoot = 'E:\\Work\\A'
  assert.equal(matchesRelocatedRoot(oldRoot, newRoot), true)
  assert.equal(matchesRelocatedRoot(oldRoot, 'E:\\Other\\B'), false)
  assert.equal(isWithin(oldRoot, 'D:\\Work\\AB'), false, 'sibling prefix is not inside')
  assert.equal(isWithin(oldRoot, 'D:\\Work\\A\\src'), true)
  assert.equal(rebasePath(oldRoot, newRoot, 'D:\\Work\\A\\src\\api'), 'E:\\Work\\A\\src\\api')
  const workspaces = [{ id: 'ws-a', directories: [{ path: oldRoot }] }]
  const plan = planRootRelocation({ workspaces, workspaceId: 'ws-a', oldRoot, newRoot, exists: p => p === 'E:\\Work\\A\\src', sessions: [
    { id: 's-root', cwd: oldRoot }, { id: 's-src', cwd: 'D:\\Work\\A\\src' }, { id: 's-gone', cwd: 'D:\\Work\\A\\gone' }, { id: 's-other', cwd: 'D:\\Elsewhere' },
  ] })
  assert.deepEqual(plan.sessions, [
    { sessionId: 's-root', from: oldRoot, to: newRoot, exact: true },
    { sessionId: 's-src', from: 'D:\\Work\\A\\src', to: 'E:\\Work\\A\\src', exact: true },
    { sessionId: 's-gone', from: 'D:\\Work\\A\\gone', to: newRoot, exact: false },
  ])
  assert.throws(() => planRootRelocation({ workspaces, workspaceId: 'missing', oldRoot, newRoot }), /工作区不存在/)
  assert.throws(() => planRootRelocation({ workspaces, workspaceId: 'ws-a', oldRoot, newRoot: 'E:\\Other\\B' }), /末级名称/)
  assert.throws(() => planSessionRelocation({ session: { id: 'running', running: true }, newDirectory: newRoot }), /正在运行/)
  assert.deepEqual(planSessionRelocation({ session: { id: 'idle', running: false, cwd: oldRoot }, newDirectory: newRoot }), { sessionId: 'idle', from: oldRoot, to: newRoot })
  assert.deepEqual(missingDirectories(workspaces, p => p !== oldRoot), [{ workspaceId: 'ws-a', title: undefined, path: oldRoot }])
  const cleanupRows = [{ id: 'a', cwd: oldRoot + '\\x' }, { id: 'b', cwd: oldRoot + '2\\x' }, { id: 'c', cwd: 'D:\\Other' }]
  assert.deepEqual(sessionsBoundToWorkspace(workspaces, 'ws-a', cleanupRows).map(s => s.id), ['a'])
  assert.equal(manifest.files.includes('relocate.js'), true)
  __testing.writeWorkspaces([
    { id: 'from-ws', title: '源', createdAt: '2026-01-01T00:00:00.000Z', directories: [{ path: root, addedAt: '2026-01-01T00:00:00.000Z' }] },
    { id: 'to-ws', title: '目标', createdAt: '2026-01-01T00:00:00.000Z', directories: [] },
  ])
  const moved = __testing.moveBoundDirectory(ctx, 'from-ws', 'to-ws', root)
  assert.equal(moved.from.directories.length, 0)
  assert.deepEqual(moved.to.directories.map(entry => entry.path), [root])
  assert.throws(() => __testing.moveBoundDirectory(ctx, 'from-ws', 'to-ws', root), /不在源工作区/)
  assert.throws(() => __testing.moveBoundDirectory(ctx, 'to-ws', 'to-ws', root), /另一个目标工作区/)
  const persistedAfterMove = __testing.readWorkspaces(ctx)
  assert.deepEqual(persistedAfterMove.find(item => item.id === 'to-ws').directories.map(entry => entry.path), [root])
  const zlib = await import('node:zlib')
  const sessionMigrate = await import('../session-migrate.js')
  assert.equal(sessionMigrate.projectKey('E:\\obsidian\\svn-repo\\deepseek-harness\\workspace'), '--E-obsidian-svn-repo-deepseek-harness-workspace--')
  assert.equal(sessionMigrate.projectKey('E:\\Work\\A'), '--E-Work-A--')
  assert.equal(sessionMigrate.encodeSessionSegment('session-abc_1.2'), 'session-abc_1.2')
  const headerPlain = Buffer.from(JSON.stringify({ type: 'session', version: 4, id: 'session-synthetic-1', createdAt: 1, cwd: oldRoot, isSeeded: false, delegationDepth: 0 }) + '\n')
  const eventFrame = zlib.zstdCompressSync(Buffer.from(JSON.stringify({ type: 'user/message', seq: 0, cwd: oldRoot }) + '\n'), { params: { [zlib.constants.ZSTD_c_checksumFlag]: 1 } })
  const original = Buffer.concat([zlib.zstdCompressSync(headerPlain, { params: { [zlib.constants.ZSTD_c_checksumFlag]: 1 } }), eventFrame])
  const rewritten = sessionMigrate.rewriteSessionHeaderFrame(original, newRoot)
  const rangesBefore = sessionMigrate.scanZstdFrames(original)
  const rangesAfter = sessionMigrate.scanZstdFrames(rewritten)
  assert.equal(rangesAfter.length, rangesBefore.length)
  assert.deepEqual(rewritten.subarray(rangesAfter[0].end), original.subarray(rangesBefore[0].end), 'event frames stay byte-for-byte unchanged')
  const headerAfter = JSON.parse(zlib.zstdDecompressSync(rewritten.subarray(rangesAfter[0].start, rangesAfter[0].end)).toString('utf8'))
  assert.equal(headerAfter.cwd, newRoot)
  assert.equal(headerAfter.id, 'session-synthetic-1')
  assert.throws(() => sessionMigrate.rewriteSessionHeaderFrame(original.subarray(0, original.length - 2), newRoot), /torn|invalid/)
  const offlineSessions = path.join(sandbox, 'offline-sessions')
  const offlineBackup = path.join(sandbox, 'offline-backup')
  const syntheticId = 'session-synthetic-1'
  const oldSessionDir = sessionMigrate.targetSessionDirectory(offlineSessions, oldRoot, syntheticId)
  fs.mkdirSync(oldSessionDir, { recursive: true })
  fs.writeFileSync(path.join(oldSessionDir, 'session.v4.jsonl.zstd'), original)
  fs.writeFileSync(path.join(oldSessionDir, 'extra-artifact.bin'), Buffer.from([1, 2, 3]))
  const migrated = sessionMigrate.migrateSessionDirectory({ sessionsRoot: offlineSessions, sessionId: syntheticId, fromCwd: oldRoot, toCwd: newRoot, backupRoot: offlineBackup })
  assert.equal(fs.existsSync(oldSessionDir), false)
  assert.equal(fs.existsSync(path.join(migrated.toDir, 'extra-artifact.bin')), true, 'other session-local artifacts move with the session')
  assert.deepEqual(fs.readFileSync(path.join(migrated.backupDir, 'session.v4.jsonl.zstd')), original, 'backup retains the original artifact bytes')
  const movedHeader = JSON.parse(zlib.zstdDecompressSync(fs.readFileSync(path.join(migrated.toDir, 'session.v4.jsonl.zstd')).subarray(0, sessionMigrate.scanZstdFrames(fs.readFileSync(path.join(migrated.toDir, 'session.v4.jsonl.zstd')))[0].end)).toString('utf8'))
  assert.equal(movedHeader.cwd, newRoot)
  assert.throws(() => sessionMigrate.migrateSessionDirectory({ sessionsRoot: offlineSessions, sessionId: syntheticId, fromCwd: oldRoot, toCwd: newRoot, backupRoot: offlineBackup }), /source session directory not found/)
  const offlineHome = path.join(sandbox, 'offline-home')
  const offlineState = path.join(offlineHome, 'workspace-tree')
  const queuedSessionDir = sessionMigrate.targetSessionDirectory(path.join(offlineHome, 'sessions'), oldRoot, syntheticId)
  fs.mkdirSync(offlineState, { recursive: true })
  fs.mkdirSync(queuedSessionDir, { recursive: true })
  fs.writeFileSync(path.join(queuedSessionDir, 'session.v4.jsonl.zstd'), original)
  fs.writeFileSync(path.join(offlineState, 'workspaces.json'), JSON.stringify([{ id: 'ws-a', title: 'A', createdAt: '2026-01-01T00:00:00.000Z', directories: [{ path: oldRoot, addedAt: '2026-01-01T00:00:00.000Z' }] }]))
  fs.writeFileSync(path.join(offlineState, 'pending-relocations.json'), JSON.stringify([{ id: 'relocation-test', workspaceUpdates: [{ workspaceId: 'ws-a', fromRoot: oldRoot, toRoot: newRoot }], sessions: [{ sessionId: syntheticId, fromCwd: oldRoot, toCwd: newRoot }] }]))
  const appliedQueue = sessionMigrate.applyPendingRelocations({ home: offlineHome })
  assert.equal(appliedQueue.applied.length, 1)
  assert.equal(appliedQueue.remaining, 0)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(offlineState, 'pending-relocations.json'), 'utf8')), [])
  assert.equal(JSON.parse(fs.readFileSync(path.join(offlineState, 'workspaces.json'), 'utf8'))[0].directories[0].path, newRoot)
  assert.equal(fs.existsSync(sessionMigrate.targetSessionDirectory(path.join(offlineHome, 'sessions'), newRoot, syntheticId)), true)
  console.log('workspace-tree offline tests passed')
} finally {
  if (previousHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = previousHome
  fs.rmSync(sandbox, { recursive: true, force: true })
}
