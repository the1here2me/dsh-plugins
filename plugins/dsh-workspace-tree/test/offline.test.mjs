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
  recoverHomeRelocations,
  relocateSessionNow,
  relocateWorkspaceRoot,
  validateFolderName,
  __testing,
} from '../index.js'

const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const patchText = fs.readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
const clientText = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
assert.ok(patchText.includes(`name: '${manifest.name}'`), 'bundle patch row must reference this package name')
assert.equal(manifest.private, undefined)
assert.ok(!patchText.includes('rulesRoot'))
assert.match(clientText, /\.wt-name\{flex:0 0 auto;min-width:max-content;overflow:visible;text-overflow:clip;white-space:nowrap\}/, 'session counts must follow names instead of being pushed to the row end')
assert.match(clientText, /\.wt-archived-row \.wt-name\{flex:1 0 auto\}/, 'archived rows keep their previous trailing layout')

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
    id: 'session-a', title: 'Alpha', cwd: nested, directory: nested, updatedAt: 42, running: false,
    agentAvailable: false, blank: false, origin: null, parentSessionId: null, archived: false, missingDirectory: false,
  })
  assert.equal(views[1].title, null)
  assert.equal(views[1].running, true)
  assert.equal(views[1].directory, root, 'each session records its effective bound directory')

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

  // Native New Session routing auto-creates the default workspace once, then reuses it.
  const defaultDir = path.join(sandbox, 'workspace')
  assert.equal(fs.existsSync(defaultDir), false)
  const defaultResolved = await __testing.resolveDefaultWorkspace(ctx)
  assert.equal(defaultResolved.created, true)
  assert.equal(defaultResolved.title, '默认工作区')
  assert.equal(defaultResolved.directory, path.resolve(defaultDir))
  assert.equal(fs.existsSync(defaultDir), true)
  assert.equal(fakeRegistry.get(defaultResolved.workspaceId)?.path, path.resolve(defaultDir))
  assert.deepEqual(__testing.readWorkspaces(ctx).find(item => item.title === '默认工作区').directories.map(item => item.path), [path.resolve(defaultDir)])
  const defaultReused = await __testing.resolveDefaultWorkspace(ctx)
  assert.equal(defaultReused.created, false)
  assert.equal(defaultReused.workspaceId, defaultResolved.workspaceId)
  assert.equal(__testing.readWorkspaces(ctx).filter(item => item.title === '默认工作区').length, 1)
  __testing.writeWorkspaces([{ id: 'ws-empty-default', title: '默认工作区', createdAt: '2026-01-01T00:00:00.000Z', directories: [] }])
  const defaultBound = await __testing.resolveDefaultWorkspace(ctx)
  assert.equal(defaultBound.created, false)
  assert.equal(defaultBound.pluginWorkspaceId, 'ws-empty-default')
  assert.equal(defaultBound.directory, path.resolve(defaultDir))
  assert.match(defaultBound.workspaceId, /^w-\d+$/)

  // DSH 0.4: native workspaces own environments; only environments.mainDirectory is available (no Workspace.path).
  {
    const previousHome = process.env.DSH_HOME
    const home04 = path.join(sandbox, 'home-04')
    const dir04 = path.join(sandbox, 'dir-04')
    fs.mkdirSync(home04, { recursive: true })
    fs.mkdirSync(dir04, { recursive: true })
    process.env.DSH_HOME = home04
    let nextId = 0
    const env04 = new Map()
    const workspaces04 = []
    const registry04 = {
      environments: {
        mainDirectory(id) {
          const env = env04.get(id)
          if (env === undefined) throw new Error('missing environment')
          return env.resources[0].path
        },
        async setResources(id, resources) {
          const env = env04.get(id)
          env.resources = resources
          return env
        },
      },
      list: () => workspaces04,
      get: id => workspaces04.find(item => item.id === id),
      async create(dir, title) {
        const directory = path.resolve(dir)
        const existing = workspaces04.find(item => normalizeForCompare(registry04.environments.mainDirectory(item.defaultEnvironmentId)) === normalizeForCompare(directory))
        if (existing !== undefined) return existing
        const id = `w04-${++nextId}`
        const environmentId = `env-${id}`
        const at = '2026-12-27T00:00:00.000Z'
        env04.set(environmentId, { id: environmentId, resources: [{ kind: 'dir', path: directory }], createdAt: at, updatedAt: at })
        const workspace = { id, defaultEnvironmentId: environmentId, title: title ?? path.basename(directory), createdAt: at, updatedAt: at, sessionIds: [], async detachSession() {} }
        workspaces04.push(workspace)
        return workspace
      },
      async delete(id) {
        const index = workspaces04.findIndex(item => item.id === id)
        if (index < 0) return false
        const [removed] = workspaces04.splice(index, 1)
        env04.delete(removed.defaultEnvironmentId)
        return true
      },
    }
    env04.set('env-legacy-1', { id: 'env-legacy-1', resources: [{ kind: 'dir', path: path.resolve(root) }], createdAt: 'now', updatedAt: 'now' })
    workspaces04.push({ id: 'workspace-04-1', defaultEnvironmentId: 'env-legacy-1', title: '新版工作区', createdAt: 'now', updatedAt: 'now', sessionIds: [], async detachSession() {} })
    ctx.get = key => key === 'workspaceRegistry' ? registry04 : undefined
    const migrated04 = __testing.workspaceViews(ctx)
    assert.equal(migrated04.length, 1)
    assert.equal(migrated04[0].title, '新版工作区')
    assert.equal(migrated04[0].directories[0].path, path.resolve(root))
    const named04 = __testing.createPendingWorkspace(ctx, '0.4 多目录工作区')
    const bound04 = await __testing.bindPendingWorkspace(ctx, named04.id, dir04)
    assert.equal(bound04.directory.path, path.resolve(dir04))
    assert.equal(workspaces04.length, 2, '0.4 registry created one workspace with an owned environment')
    assert.equal(typeof workspaces04[1].path, 'undefined', 'the fixture deliberately has no legacy Workspace.path')
    assert.equal(registry04.environments.mainDirectory(workspaces04[1].defaultEnvironmentId), path.resolve(dir04))
    assert.equal(await __testing.removeDirectoryFromWorkspace(ctx, named04.id, dir04), true)
    assert.equal(workspaces04.length, 1)
    process.env.DSH_HOME = previousHome
  }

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
  assert.equal(manifest.version, '1.6.0')
  assert.equal(manifest.engines?.dsh, '^0.4.0-rc.1')
  const clientSource = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(clientSource, /inject: \['slots', 'locale', 'uiWorkspace', 'sessions', 'workspaces', 'sidebarRight', 'contextMenus', 'layout', 'uiSession'\]/, 'tabs must use the native layout service and sidebar must read DSH current session binding')
  assert.match(clientSource, /const workspaceList = ctx\.workspaces\?\.list \?\? ctx\.uiWorkspace\.workspaces\?\.list/, 'default-workspace routing must use the 0.4 workspaces service with an older-service fallback')
  assert.match(clientSource, /getPanelInfo: \(\) => ctx\.layout\.panelInfo\.getSnapshot\(\)/)
  assert.match(clientSource, /subscribePanel: listener => ctx\.layout\.panelInfo\.subscribe\(listener\)/)
  assert.match(clientSource, /const conversationVisible = \(panelInfo\?\.activePanelId \?\? null\) === null/)
  assert.match(clientSource, /if \(!hasTabs\) \{\s*setRect\(null\)\s*return undefined\s*\}\s*if \(!conversationVisible\) return undefined/, 'leaving the conversation must keep the cached geometry; only having no tabs clears it')
  assert.match(clientSource, /measure\(\)\s*schedule\(\)\s*window\.addEventListener\('resize', schedule\)/, 'returning to a conversation must measure synchronously before paint and keep observing later resizes')
  assert.match(clientSource, /\}, \[hasTabs, activeId, activeBlank, conversationVisible\]\)/)
  assert.match(clientSource, /if \(!hasTabs \|\| visibleIds\.length === 0 \|\| !conversationVisible\) return null/, 'global plugin main panels must not render session tabs')
  assert.match(clientSource, /\.wt-tab\{[^\n]*flex:0 0 170px;width:170px;min-width:0;max-width:170px;/, 'tabs must keep a fixed width so clipping triggers the overflow menu')
  assert.match(clientSource, /const hiddenIds = overflowIds\.filter\(id => byId\[id\] !== undefined && !minimized\.has\(id\)\)/, 'the overflow menu must include only horizontally clipped visible tabs, not minimized tabs')
  assert.match(clientSource, /const hiddenKey = hiddenIds\.join\('\\u0000'\)/, 'hidden-tab identity must be tracked for the restore-popup effect')
  assert.match(clientSource, /if \(hiddenIds\.length === 0 && restoreOpen\) closeRestore\(\)/, 'restore popup must close only when no hidden tabs remain')
  assert.match(clientSource, /\}, \[hiddenKey, restoreOpen, closeRestore\]\)/, 'restore popup effect must follow hidden-tab changes')
  assert.doesNotMatch(clientSource, /if \(overflowIds\.length === 0 && restoreOpen\) closeRestore\(\)/, 'restore popup must close from the hidden-tab key, not the raw overflow list')
  assert.match(clientSource, /const hiddenCount = hiddenIds\.length/, 'the chevron toggle must use the clipped-tabs-only hidden set')
  assert.match(clientSource, /hiddenIds\.length === 0 \? null : h\('button', \{[\s\S]*?className: 'wt-tabs-more'/, 'chevron must render only when horizontally clipped tabs exist')
  assert.match(clientSource, /const \[restoreKeptForMenu, setRestoreKeptForMenu\] = useState\(false\)/, 'overflow popup needs a keep-mounted-while-native-menu state')
  assert.match(clientSource, /const \[nativeMenuOpen, setNativeMenuOpen\] = useState\(false\)/)
  assert.match(clientSource, /const fromRestore = event\.currentTarget instanceof Element && event\.currentTarget\.closest\('\.wt-tabs-restore'\) !== null/)
  assert.match(clientSource, /if \(fromRestore\) setRestoreKeptForMenu\(true\)\s*else closeRestore\(\)/)
  assert.match(clientSource, /if \(restoreKeptForMenu && !nativeMenuOpen\) setRestoreKeptForMenu\(false\)/, 'native-menu close must release the keep-mounted guard')
  assert.match(clientSource, /if \(restoreKeptForMenu\) return/, 'kept overflow trigger must not be closed by outside pointerdown while the menu is open')
  assert.doesNotMatch(clientSource, /visibility: restoreHiddenForMenu/, 'overflow popup must remain visible while the native menu is open')
  assert.doesNotMatch(clientSource, /const openTabMenu = [\s\S]*?setRestoreOpen\(false\)[\s\S]*?host\.openMenu/, 'overflow right-click must not unmount its trigger before the native menu opens')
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
  assert.match(clientSource, /const \[sessionSnapshot, setSessionSnapshot\] = useState\(\(\) => host\.getSnapshot\(\)\)/, 'sidebar must follow the live DSH session snapshot')
  assert.match(clientSource, /getCurrentSessionId: \(\) => ctx\.uiSession\.adapter\.current\.getSnapshot\(\)\.key \?\? null/, 'active highlight must follow the DSH official current session binding')
  assert.match(clientSource, /subscribeCurrentSession: listener => ctx\.uiSession\.adapter\.current\.subscribe\(listener\)/)
  assert.match(clientSource, /const \[currentSessionId, setCurrentSessionId\] = useState\(\(\) => host\.getCurrentSessionId\(\)\)/)
  assert.match(clientSource, /const activeSessionId = typeof currentSessionId === 'string' && currentSessionId\.length > 0\s*\? currentSessionId\s*: retainedLiveRow === undefined \? null : retainedLiveRow\.id \?\? retainedLiveRow\.sessionId \?\? null/)
  assert.match(clientSource, /const retainedLiveRow = Object\.values\(sessionSnapshot\?\.byId \?\? \{\}\)\.find\(row => \(row\.retainedBy\?\.mainView \?\? 0\) > 0\)/, 'retained row remains only a fallback when uiSession has no current binding')
  assert.match(clientSource, /const activeDirectoryRaw = conversationShown && activeSessionId !== null \? sessionDirectory\(activeListed \?\? activeLiveRow \?\? \{\}\) : null/)
  assert.match(clientSource, /className: 'wt-icon-btn wt-locate-btn'/)
  assert.match(clientSource, /disabled: actionBusy \|\| activeDirectory === null, onClick: \(\) => void locateActiveDirectory\(\)/)
  assert.match(clientSource, /row\.scrollIntoView\(\{ block: 'center', inline: 'nearest' \}\)/, 'locate must scroll the highlighted directory row into view')
  assert.equal((clientSource.match(/scrollIntoView\(/g) ?? []).length, 1, 'only an explicit locate click may scroll the directory tree')
  assert.match(clientSource, /'data-wt-active-dir': activeDirectoryRow \? 'true' : undefined/)
  assert.match(clientSource, /\.wt-row\.wt-active-dir,\.wt-row\.wt-active-dir:hover\{background:color-mix\(in srgb,var\(--dsw-alias-label-primary\) 6%,transparent\)\}/, 'active directory must keep a subtle gray background')
  assert.match(clientSource, /function directoryPathChain\(root, target\)/)
  assert.match(clientSource, /const anchor = event\.currentTarget\s*const position = positionPopover\(anchor\)\s*setPopover\(\{ path, title, anchor, left: position\.left, top: position\.top, pinned, workspaceId \}\)/, 'hover popup must store the real count element as its anchor')
  assert.match(clientSource, /window\.addEventListener\('scroll', schedule, true\)/, 'popup must follow the count when the directory list scrolls')
  assert.match(clientSource, /observer\?\.observe\(anchor\)\s*if \(popoverRef\.current !== null\) observer\?\.observe\(popoverRef\.current\)/, 'popup and count must be observed for resize-driven repositioning')
  assert.match(clientSource, /renameSession: async \(sessionId, title\) => \{\s*const result = await ctx\.sessions\.using\(sessionId, \{ source: 'workspaceOperation' \}, reference => reference\.binding\.session\.rename\(title\)\)\s*if \(!result\.ok\) throw new Error\(result\.error\.message\)/, 'rename must use the official DSH session API')
  assert.match(clientSource, /const currentTitle = typeof byId\[id\]\?\.title === 'string' \? byId\[id\]\.title\.trim\(\) : ''/)
  assert.match(clientSource, /id: 'workspaceTree\.session', target: 'workspaceTree\.session'[\s\S]*?menuAction\('rename-session', 'renameSession'/, 'sidebar session menu must expose rename')
  assert.match(clientSource, /id: 'workspaceTree\.tab', target: 'workspaceTree\.tab'[\s\S]*?menuAction\('rename-session', 'renameSession'[\s\S]*?menuAction\('tab-first'/, 'visible and overflow tab menu must expose rename')
  assert.match(clientSource, /tabCloseOthers: '关闭其它页签', tabCloseAll: '关闭所有页签'/)
  assert.match(clientSource, /tabCloseOthers: 'Close other tabs', tabCloseAll: 'Close all tabs'/)
  assert.match(clientSource, /const totalTabs = order\.filter\(item => byId\[item\] !== undefined\)\.length/)
  assert.match(clientSource, /canCloseOthers: totalTabs > 1, canCloseAll: totalTabs > 0/)
  assert.match(clientSource, /menuAction\('tab-close-others', 'tabCloseOthers',[\s\S]*?disabled: v\.canCloseOthers !== true, separatorBefore: true/)
  assert.match(clientSource, /menuAction\('tab-close-all', 'tabCloseAll',[\s\S]*?disabled: v\.canCloseAll !== true/)
  assert.match(clientSource, /const closeOtherTabs = id => \{[\s\S]*?setOrder\(prev => prev\.filter\(item => item === id\)\)[\s\S]*?if \(id !== activeId\)[\s\S]*?host\.openSession\(id\)/)
  assert.match(clientSource, /const closeAllTabs = \(\) => \{[\s\S]*?setOrder\(\[\]\)[\s\S]*?setMinimized\(new Set\(\)\)[\s\S]*?persistClosedAll\(true\)[\s\S]*?host\.clearSession\(\)/)
  assert.match(clientSource, /else if \(detail\.action === 'tab-close-others'\) closeOtherTabs\(id\)\s*else if \(detail\.action === 'tab-close-all'\) closeAllTabs\(\)/)
  assert.match(clientSource, /dialog\.kind === 'renameSession'[\s\S]*?await host\.renameSession\(dialog\.id, value\.trim\(\)\)/)
  assert.match(clientSource, /\.wt-tabs-restore\{position:fixed;z-index:1090;/, 'overflow popup must sit below the DSH native context menu portal (1100)')
  assert.match(clientSource, /hasOpenMenu: \(\) => ctx\.contextMenus\.active\.getSnapshot\(\) !== null/)
  assert.match(clientSource, /wt-popover-suppressed/)
  assert.match(clientSource, /ctx\.uiWorkspace\.startSession = startSessionProxy/, 'new session must route through the default workspace proxy')
  assert.match(clientSource, /String\(ctx\.uiWorkspace\.startSession\)\.includes\('startSessionProxy'\)/)
  assert.match(clientSource, /resolveDefaultWorkspace: \(\) => request\('\/workspace\/default\/resolve', \{ method: 'POST' \}\)/)
  assert.match(clientSource, /const startSessionProxy = function \(workspaceId, options\) \{\s*if \(workspaceId !== undefined\) return nativeStart\.call\(ctx\.uiWorkspace, workspaceId, options\)/)
  assert.match(clientSource, /const resolved = await api\.resolveDefaultWorkspace\(\)/)
  assert.match(clientSource, /if \(options === undefined\) \{\s*const created = await api\.createSession\(resolved\.directory\)\s*host\.openSession\(created\.sessionId\)/)
  assert.match(clientSource, /nativeStart\.call\(ctx\.uiWorkspace, resolved\.workspaceId, options\)/)
  assert.match(clientSource, /ctx\.uiWorkspace\.startSession === startSessionProxy\) ctx\.uiWorkspace\.startSession = nativeStart/)
  assert.match(clientSource, /tabRunning: '运行中', tabBackgroundRunning: '后台静默运行中', tabHiddenRunning: '收起的页签中有后台运行任务'/)
  assert.match(clientSource, /tabRunning: 'Running', tabBackgroundRunning: 'Running silently in background', tabHiddenRunning: 'A hidden tab is running in the background'/)
  assert.match(clientSource, /\.wt-tab-mode\{display:inline-block;flex:none;height:auto;padding:0 2px;border-radius:0;background:transparent;color:var\(--dsw-alias-label-tertiary\);font-size:11px;line-height:1\.4;font-weight:400;letter-spacing:0;white-space:nowrap\}/)
  assert.match(clientSource, /\.wt-tab \.wt-tab-mode-running,\.wt-tab-active \.wt-tab-mode-running\{position:relative;z-index:0;color:var\(--dsw-alias-brand-primary,#3b82f6\);animation:wt-tab-running-pulse 1\.3s ease-in-out infinite\}/)
  assert.match(clientSource, /\.wt-tab-mode-running::before\{content:'';position:absolute;inset:-3px -4px;z-index:-1;border-radius:5px;background:color-mix\(in srgb,var\(--dsw-alias-brand-primary,#3b82f6\) 20%,transparent\);pointer-events:none\}/)
  assert.match(clientSource, /@keyframes wt-tab-running-pulse\{0%,100%\{opacity:1\}50%\{opacity:\.38\}\}/)
  assert.doesNotMatch(clientSource, /\.wt-tab-mode-running\{[^\n]*transform:|@keyframes wt-tab-running-pulse\{[^\n]*transform:/, 'running badge must not resize or transform the label text')
  assert.doesNotMatch(clientSource, /^@media \(prefers-reduced-motion:reduce\)\{\.wt-tab \.wt-tab-mode-running,\.wt-tab-active \.wt-tab-mode-running\{animation:none;opacity:\.9\}\}/m, 'reduced-motion must not disable the running-tab pulse')
  assert.match(clientSource, /const running = row\.running === true/)
  assert.equal((clientSource.match(/h\('span', \{ className: 'wt-tab-mode' \+ \(running \? ' wt-tab-mode-running' : ''\), title: running \? stateLabel : undefined \}, mode\.label\)/g) ?? []).length, 2, 'both visible and hidden tab rows must keep the short mode text inside the same running badge')
  assert.equal((clientSource.match(/const stateLabel = running \? \(active \? t\('tabRunning'\) : t\('tabBackgroundRunning'\)\) : mode\.title/g) ?? []).length, 2)
  assert.match(clientSource, /const hiddenIds = overflowIds\.filter\(id => byId\[id\] !== undefined && !minimized\.has\(id\)\)/, 'the hidden-tab list must contain only horizontally clipped visible tabs')
  assert.match(clientSource, /const hiddenRunning = hiddenIds\.some\(id => byId\[id\]\.running === true\)/)
  assert.match(clientSource, /hiddenIds\.length === 0 \? null : h\('button'/)
  assert.match(clientSource, /className: 'wt-tabs-more' \+ \(hiddenRunning \? ' wt-tabs-more-running' : ''\)/)
  assert.match(clientSource, /\.wt-tabs-more\.wt-tabs-more-running\{[^\n]*background:color-mix\([^\n]*animation:wt-tab-running-pulse 1\.3s ease-in-out infinite\}/)
  assert.match(clientSource, /restoreOpen && hiddenIds\.length > 0 \? h\('div'/)
  assert.match(clientSource, /hiddenIds\.map\(id => \{/)
  assert.match(clientSource, /menuAction\('copy-directory-path', 'copyDirectoryPath'/)
  assert.match(clientSource, /await writeClipboard\(directoryPath\)/)
  assert.match(clientSource, /kind: 'workspaceTree\.file'/)
  assert.match(clientSource, /id: 'workspaceTree\.file', target: 'workspaceTree\.file'/)
  assert.match(clientSource, /menuAction\('copy-file-path', 'copyFilePath'/)
  assert.match(clientSource, /menuAction\('open-file-folder', 'openContainingFolder'/)
  assert.match(clientSource, /await writeClipboard\(filePath\)/)
  assert.match(clientSource, /async function relocateDirectory\(workspaceId, oldRoot\)[\s\S]*?host\.pickDirectory\(\)[\s\S]*?api\.relocateWorkspace\(workspaceId, oldRoot, target\)/)
  assert.doesNotMatch(clientSource, /setPicker\(\{ kind: 'relocate'/)
  assert.match(clientSource, /function sessionDirectory\(session\)/)
  assert.match(clientSource, /normPath\(directory\) === wanted/)
  assert.match(clientSource, /actions\.push\(menuAction\('relocate-directory'[\s\S]*?actions\.push\(menuAction\('unbind-directory'/)
  assert.doesNotMatch(clientSource, /if \(v\.missing\) actions\.push\(menuAction\('relocate-directory'/)
  assert.match(clientSource, /\.wt-workspace-name\{font-size:13px;line-height:20px;font-weight:400;letter-spacing:0\}/)
  assert.match(clientSource, /\.wt-row\.wt-dir-missing,\.wt-row\.wt-dir-missing:hover,\.wt-row\.wt-dir-missing:active\{color:var\(--dsw-alias-state-error-primary\)\}/)
  assert.match(clientSource, /if \(dirErrors\[parentPath\]\) return null/)
  assert.doesNotMatch(clientSource, /dirErrors\[parentPath\]\) return h\('div'/)
  assert.match(clientSource, /const selectAndExpand = parent => \{[\s\S]*?setSelected\(parent\)[\s\S]*?setExpanded\(prev => \(\{ \.\.\.prev, \[parent\]: true \}\)\)[\s\S]*?void load\(parent\)/)
  assert.match(clientSource, /onClick: \(\) => selectAndExpand\(parent\)/)
  assert.doesNotMatch(clientSource, /onDoubleClick: \(\) => onPick\(parent\)/)
  assert.match(clientSource, /function DirectoryPicker\(\{ roots, title, warning, currentDirectory = '', t, onPick, onClose \}\)/)
  assert.match(clientSource, /const isCurrentDirectory = directoryPath => typeof currentDirectory === 'string'/)
  assert.match(clientSource, /if \(!isCurrentDirectory\(parent\)\) setSelected\(parent\)/)
  assert.match(clientSource, /className: 'wt-picker-check' \+ \(current \? ' wt-picker-check-disabled' : ''\)/)
  assert.match(clientSource, /type: 'checkbox', checked: selected === parent, disabled: current,[^\n]*onChange: \(\) => \{ if \(!current\) setSelected\(parent\) \}/)
  assert.match(clientSource, /type: 'checkbox', checked: selected === path, disabled: current,[^\n]*onChange: \(\) => \{ if \(!current\) setSelected\(path\) \}/)
  assert.match(clientSource, /function startSessionRelocation\(session\) \{[\s\S]*?setPicker\(\{ kind: 'session', sessionId: session\.id, currentDirectory: sessionDirectory\(session\) \?\? '', title: t\('pickerTitleChange'\) \}\)/)
  assert.match(clientSource, /currentDirectory: picker\.currentDirectory \?\? ''/)
  assert.match(clientSource, /\.wt-picker-check-box\{[^}]*box-sizing:border-box;[^}]*border-radius:4px;[^}]*color:var\(--dsw-alias-bg-base\)/)
  assert.match(clientSource, /\.wt-picker-check input:checked\+\.wt-picker-check-box\{border-color:var\(--dsw-alias-label-primary\);background:var\(--dsw-alias-label-primary\)\}/)
  assert.match(clientSource, /\.wt-picker-check input:disabled\+\.wt-picker-check-box\{[^}]*border-style:dashed/)
  assert.doesNotMatch(clientSource, /accent-color:var\(--dsw-alias-state-business-primary\)/)
  assert.match(clientSource, /async function choosePicked\(target\)[\s\S]*?if \(current\.kind === 'session'\) await api\.relocateSession\(current\.sessionId, target\)/)
  assert.doesNotMatch(clientSource, /再登记离线更换目录|before queueing a directory change/)
  assert.match(clientSource, /const wanted = normPath\(folder\)[\s\S]*?normPath\(directory\) === wanted/)
  assert.match(clientSource, /const roots = \(workspace\?\.directories \?\? \[\]\)\.map\(directory => directory\.path\)[\s\S]*?roots\.some\(root => isUnder\(directory, root\)\)/)
  assert.doesNotMatch(clientSource, /directoryCountState|descendantShows|branchShows/)
  assert.match(clientSource, /const group = sessionsFor\(entry\.path\)[\s\S]*?group\.length > 0 \? h\('span', \{/)
  assert.match(clientSource, /if \(kind !== 'error'\) return/)
  assert.match(clientSource, /setTimeout\(\(\) => \{ setNotice\(null\); noticeTimer\.current = null \}, 6500\)/)
  assert.match(clientSource, /onContextMenu: event => openFileMenu\(event, entry\.path, entry\.name\)/)
  const hostSource = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  assert.match(hostSource, /sub === '\/session\/relocate'[\s\S]*?await relocateSessionNow\(ctx, body\.sessionId, body\.toCwd\)/)
  assert.match(hostSource, /sub === '\/file\/open-folder'/)
  assert.match(hostSource, /await openFolder\(ctx, path\.dirname\(fileAbs\)\)/)
  assert.match(hostSource, /if \(!stat\.isFile\(\)\) throw new Error\('要打开的路径不存在或不是文件'\)/)
  assert.match(hostSource, /sub === '\/workspace\/default\/resolve'[\s\S]*?await resolveDefaultWorkspace\(ctx\)/)
  assert.match(hostSource, /export async function resolveDefaultWorkspace\(ctx\)/)
  assert.match(hostSource, /export function defaultWorkspaceDirectory\(\) \{\s*return path\.join\(resolveHome\(\), 'workspace'\)\s*\}/)
  assert.match(hostSource, /title === DEFAULT_WORKSPACE_TITLE/)
  assert.match(hostSource, /await bindPendingWorkspace\(ctx, pending\.id, defaultDir\)/)
  assert.match(hostSource, /const registered = await ensureRegistryWorkspace\(ctx, directory\)/)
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
  __testing.writeTabsState({ order: ['s-1', 's-2', 's-1', '', 's-3'], minimized: ['s-2', 's-2'] })
  assert.deepEqual(__testing.readTabsState(), { closedAll: false, order: ['s-1', 's-2', 's-3'], minimized: ['s-2'] })
  __testing.writeTabsState({ order: ['s-2', 's-1'], minimized: [] })
  assert.equal(__testing.readTabsClosedAll(), false)
  assert.deepEqual(__testing.readTabsState().order, ['s-2', 's-1'], 'tab layout persists without losing closed-all')
  __testing.writeTabsClosedAll(true)
  assert.deepEqual(__testing.readTabsState(), { closedAll: true, order: ['s-2', 's-1'], minimized: [] }, 'closed-all update keeps saved tab layout')
  assert.match(hostSource, /sub === '\/tabs\/state'[\s\S]*?writeTabsState\(body\)/)
  assert.match(clientSource, /workspace-tree:session-new-request/)
  assert.match(clientSource, /getTabsClosedAll: async \(\) =>/)
  assert.match(clientSource, /setTabsClosedAll: async closed =>/)
  assert.match(clientSource, /if \(!prefsLoaded \|\| activeId === null\) return/)
  assert.match(clientSource, /if \(closedAllRef\.current\)[\s\S]*?host\.clearSession\(\)/)
  assert.match(clientSource, /if \(closedAllRef\.current\) pendingReleaseRef\.current = true/)
  assert.match(clientSource, /if \(pendingReleaseRef\.current\) \{[\s\S]*?pendingReleaseRef\.current = false[\s\S]*?persistClosedAll\(false\)[\s\S]*?\} else \{[\s\S]*?host\.clearSession\(\)/)
  assert.doesNotMatch(clientSource, /if \(closedAllRef\.current\) persistClosedAll\(false\)/)
  assert.match(clientSource, /host\.getTabsState\(\)/)
  assert.match(clientSource, /host\.setTabsState\?\.\(snapshot\)/)
  assert.match(clientSource, /getTabsState: async \(\) =>/)
  assert.match(clientSource, /setTabsState: async patch =>/)
  assert.match(clientSource, /missingTabsTimerRef\.current = setTimeout\([\s\S]*?gone = missing\.filter\(id => !alive\.has\(id\)\)/)
  assert.match(clientSource, /if \(!hasVisible\) persistClosedAll\(true\)/)
  assert.match(fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8'), /sub === '\/tabs\/closed-all'/)
  assert.match(fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8'), /removeSessionProjectionCache\(sessionId\)/)
  assert.match(clientSource, /const showPopover = useCallback\(\(event, path, title, pinned = false, workspaceId = null\) => \{\s*if \(nativeMenuOpenRef\.current\) return/)
  assert.match(clientSource, /action === 'new-session'\) \{ setPopover\(null\); void createSession\(p\.path\)/)
  assert.match(clientSource, /if \(nativeMenuOpenRef\.current\) return/)
  assert.match(clientSource, /\.wt-popover-suppressed\{z-index:1099;pointer-events:none\}/)
  assert.match(clientSource, /--dsw-menu-surface-fill/)
  assert.match(clientSource, /--dsw-elevation-prominent/)
  const { matchesRelocatedRoot, planHomeRelocations, planRootRelocation, planSessionRelocation, rebasePath, isWithin, missingDirectories, sessionsBoundToWorkspace } = await import('../relocate.js')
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
  const movedWorkspace = [{ id: 'ws-moved', title: 'Moved', directories: [{ path: 'D:\\OldHome\\workspace' }] }]
  assert.deepEqual(planHomeRelocations({ workspaces: movedWorkspace, home: 'E:\\NewHome', existsDirectory: p => p === 'E:\\NewHome\\workspace' }), [
    { workspaceId: 'ws-moved', title: 'Moved', oldRoot: 'D:\\OldHome\\workspace', newRoot: 'E:\\NewHome\\workspace' },
  ])
  assert.deepEqual(planHomeRelocations({ workspaces: movedWorkspace, home: 'E:\\NewHome', existsDirectory: () => false }), [], 'a missing candidate is not assumed')
  assert.deepEqual(planHomeRelocations({ workspaces: [...movedWorkspace, { id: 'ws-new', directories: [{ path: 'E:\\NewHome\\workspace' }] }], home: 'E:\\NewHome', existsDirectory: p => p === 'E:\\NewHome\\workspace' }), [], 'an already-bound target is not assigned twice')
  assert.deepEqual(planHomeRelocations({ workspaces: [...movedWorkspace, { id: 'ws-other', directories: [{ path: 'F:\\Elsewhere\\workspace' }] }], home: 'E:\\NewHome', existsDirectory: p => p === 'E:\\NewHome\\workspace' }), [], 'two stale bindings for one candidate are ambiguous')
  assert.deepEqual(planHomeRelocations({ workspaces: [{ id: 'ws-renamed', directories: [{ path: 'D:\\OldHome\\Other' }] }], home: 'E:\\NewHome', existsDirectory: p => p === 'E:\\NewHome\\workspace' }), [], 'a different basename is not guessed')
  assert.throws(() => planRootRelocation({ workspaces, workspaceId: 'missing', oldRoot, newRoot }), /工作区不存在/)
  assert.throws(() => planRootRelocation({ workspaces, workspaceId: 'ws-a', oldRoot, newRoot: 'E:\\Other\\B' }), /末级名称/)
  assert.throws(() => planSessionRelocation({ session: { id: 'running', running: true }, newDirectory: newRoot }), /正在运行/)
  assert.deepEqual(planSessionRelocation({ session: { id: 'idle', running: false, cwd: oldRoot }, newDirectory: newRoot }), { sessionId: 'idle', from: oldRoot, to: newRoot })
  assert.deepEqual(missingDirectories(workspaces, p => p !== oldRoot), [{ workspaceId: 'ws-a', title: undefined, path: oldRoot }])
  const cleanupRows = [{ id: 'a', cwd: oldRoot + '\\x' }, { id: 'b', cwd: oldRoot + '2\\x' }, { id: 'c', cwd: 'D:\\Other' }]
  assert.deepEqual(sessionsBoundToWorkspace(workspaces, 'ws-a', cleanupRows).map(s => s.id), ['a'])
  assert.equal(manifest.files.includes('relocate.js'), true)
  assert.equal(manifest.files.includes('session-directories.js'), true)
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
  assert.equal(sessionMigrate.projectKey('D:\\Projects\\Demo Workspace\\repo'), '--D-Projects-Demo~0020Workspace-repo--')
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

  // Session directory records are independent of DSH's immutable headers.
  const directoryState = await import('../session-directories.js')
  const oneRoot = [{ id: 'ws-new', directories: [{ path: 'E:\\NewHome\\workspace' }] }]
  const onlyNewRoot = p => p === 'E:\\NewHome\\workspace'
  const emptyDirectoryState = directoryState.normalizeDirectoryState(null)
  assert.equal(directoryState.resolveSessionDirectory({
    state: emptyDirectoryState, session: { id: 'old-live', cwd: 'D:\\OldHome\\workspace' }, workspaces: oneRoot, existsDirectory: onlyNewRoot,
  }), 'E:\\NewHome\\workspace', 'a missing old root with the same folder name falls back to the rebound root')
  const twoSameNameRoots = [
    { id: 'ws-one', directories: [{ path: 'E:\\NewHome\\workspace' }] },
    { id: 'ws-two', directories: [{ path: 'F:\\OtherHome\\workspace' }] },
  ]
  assert.equal(directoryState.resolveSessionDirectory({
    state: emptyDirectoryState, session: { id: 'ambiguous', cwd: 'D:\\OldHome\\workspace' }, workspaces: twoSameNameRoots,
    existsDirectory: p => p === 'E:\\NewHome\\workspace' || p === 'F:\\OtherHome\\workspace',
  }), null, 'an ambiguous same-name fallback is not guessed')
  const recordedNested = directoryState.normalizeDirectoryState({ sessions: { s1: { path: 'E:\\NewHome\\workspace\\src' }, s2: { path: 'E:\\NewHome\\workspace\\missing' } } })
  assert.equal(directoryState.resolveSessionDirectory({
    state: recordedNested, session: { id: 's1', cwd: 'D:\\OldHome\\workspace\\src' }, workspaces: oneRoot,
    existsDirectory: p => p === 'E:\\NewHome\\workspace' || p === 'E:\\NewHome\\workspace\\src',
  }), 'E:\\NewHome\\workspace\\src', 'a recorded directory wins over the stale DSH header')
  assert.equal(directoryState.resolveSessionDirectory({
    state: recordedNested, session: { id: 's2', cwd: 'D:\\OldHome\\workspace\\missing' }, workspaces: oneRoot, existsDirectory: onlyNewRoot,
  }), 'E:\\NewHome\\workspace', 'a recorded but missing subdirectory falls back to the bound root')
  const remapInput = directoryState.normalizeDirectoryState({ sessions: {
    r1: { path: 'D:\\OldRoot\\sub' }, r2: { path: 'D:\\OldRoot\\gone' }, r3: { path: 'X:\\Elsewhere' },
  } })
  const remapped = directoryState.remapSessionDirectories({
    state: remapInput,
    sessions: [
      { sessionId: 'r1', cwd: 'D:\\OldRoot\\sub' },
      { sessionId: 'r2', cwd: 'D:\\OldRoot\\gone' },
      { sessionId: 'r3', cwd: 'X:\\Elsewhere' },
    ],
    oldRoot: 'D:\\OldRoot', newRoot: 'E:\\NewRoot', now: () => '2026-12-21T00:00:00.000Z',
    existsDirectory: p => p === 'E:\\NewRoot' || p === 'E:\\NewRoot\\sub',
  })
  assert.equal(remapped.state.sessions.r1.path, 'E:\\NewRoot\\sub')
  assert.equal(remapped.state.sessions.r2.path, 'E:\\NewRoot', 'a missing relative directory falls back to the new root')
  assert.equal(remapped.state.sessions.r3.path, 'X:\\Elsewhere', 'unrelated sessions are untouched')
  assert.deepEqual(remapped.changedIds.sort(), ['r1', 'r2'])
  assert.equal(remapped.state.aliases[0].from, 'D:\\OldRoot')
  assert.equal(remapped.state.aliases[0].to, 'E:\\NewRoot')
  assert.equal(directoryState.resolveSessionDirectory({
    state: remapped.state, session: { id: 'r1', cwd: 'D:\\OldRoot\\sub' }, workspaces: [{ id: 'ws', directories: [{ path: 'E:\\NewRoot' }] }],
    existsDirectory: p => p === 'E:\\NewRoot' || p === 'E:\\NewRoot\\sub',
  }), 'E:\\NewRoot\\sub')
  const nestedAliasState = directoryState.normalizeDirectoryState({
    sessions: { nested: { path: 'E:\\NewHome\\workspace\\rag' } },
    aliases: [{ from: 'E:\\NewHome\\workspace\\rag', to: 'E:\\NewHome\\workspace' }],
  })
  const nestedExists = p => p === 'E:\\NewHome\\workspace' || p === 'E:\\NewHome\\workspace\\rag'
  assert.equal(directoryState.resolveSessionDirectory({
    state: nestedAliasState, session: { id: 'nested', cwd: 'D:\\Old\\deepseek-rag' }, workspaces: oneRoot, existsDirectory: nestedExists,
  }), 'E:\\NewHome\\workspace\\rag', 'an explicit session record wins over a root alias that maps back to its parent')
  const nestedRecorded = directoryState.recordSessionDirectories({
    state: nestedAliasState, sessions: [{ sessionId: 'nested', cwd: 'D:\\Old\\deepseek-rag' }], workspaces: oneRoot, existsDirectory: nestedExists,
  })
  assert.equal(nestedRecorded.directories.nested, 'E:\\NewHome\\workspace\\rag')
  assert.equal(nestedRecorded.state.sessions.nested.path, 'E:\\NewHome\\workspace\\rag')
  assert.equal(nestedRecorded.changed, false, 'refresh keeps the explicit nested target instead of rewriting it to the parent')

  // Moving DSH_HOME only rebinds metadata. Both the visible root session and
  // its subagent keep their original DSH artifacts byte-for-byte.
  function writeSyntheticArtifact(targetHome, id, cwd, headerExtra = {}) {
    const dir = sessionMigrate.targetSessionDirectory(path.join(targetHome, 'sessions'), cwd, id)
    fs.mkdirSync(dir, { recursive: true })
    const header = Buffer.from(JSON.stringify({ type: 'session', version: 4, id, createdAt: 1, cwd, isSeeded: false, delegationDepth: 0, ...headerExtra }) + '\n')
    const event = zlib.zstdCompressSync(Buffer.from(JSON.stringify({ type: 'user/message', seq: 0, cwd }) + '\n'), { params: { [zlib.constants.ZSTD_c_checksumFlag]: 1 } })
    const bytes = Buffer.concat([zlib.zstdCompressSync(header, { params: { [zlib.constants.ZSTD_c_checksumFlag]: 1 } }), event])
    fs.writeFileSync(path.join(dir, 'session.v4.jsonl.zstd'), bytes)
    return { dir, bytes, event }
  }
  const autoHome = path.join(sandbox, 'auto-home')
  const autoNewRoot = path.join(autoHome, 'workspace')
  const autoOldRoot = path.join(sandbox, 'old-home', 'workspace')
  fs.mkdirSync(autoNewRoot, { recursive: true })
  process.env.DSH_HOME = autoHome
  const autoFixtures = [
    { id: 'session-auto-root', cwd: autoOldRoot, extra: {}, origin: null, parent: null },
    { id: 'session-auto-child', cwd: autoOldRoot, extra: { origin: 'subagent', parentSession: 'session-auto-root' }, origin: 'subagent', parent: 'session-auto-root' },
  ].map(item => ({ ...item, ...writeSyntheticArtifact(autoHome, item.id, item.cwd, item.extra) }))
  __testing.writeWorkspaces([{ id: 'ws-auto', title: '自动迁移', createdAt: '2026-01-01T00:00:00.000Z', directories: [{ path: autoOldRoot, addedAt: '2026-01-01T00:00:00.000Z' }] }])
  const autoNativeCreated = []
  const autoItems = autoFixtures.map(item => ({ sessionId: item.id, cwd: item.cwd, running: false, agentAvailable: false, origin: item.origin, parentSessionId: item.parent }))
  const autoCtx = {
    get(key) {
      if (key === 'workspaceRegistry') return { list: () => [], async create(dir) { autoNativeCreated.push(dir); return { id: 'native-auto', path: dir } } }
      if (key === 'sessionController') return { async list() { return { items: autoItems } } }
      if (key === 'agents') return { get: () => undefined }
      return undefined
    },
    logger: { warn() {} },
  }
  const autoResult = await recoverHomeRelocations(autoCtx)
  assert.equal(autoResult.applied.length, 1)
  assert.equal(autoResult.skipped.length, 0)
  assert.equal(autoResult.applied[0].metadataOnly, true)
  assert.deepEqual([...autoResult.applied[0].remappedSessions].sort(), autoFixtures.map(item => item.id).sort(), 'root and subagent sessions are recorded under the rebound root')
  assert.equal(path.resolve(__testing.readWorkspaces(autoCtx)[0].directories[0].path), path.resolve(autoNewRoot))
  assert.deepEqual(autoNativeCreated.map(item => path.resolve(item)), [path.resolve(autoNewRoot)])
  for (const item of autoFixtures) {
    assert.equal(fs.existsSync(item.dir), true, 'DSH session artifact directory is not moved')
    assert.deepEqual(fs.readFileSync(path.join(item.dir, 'session.v4.jsonl.zstd')), item.bytes, 'DSH session artifact stays byte-for-byte identical')
    assert.equal(fs.existsSync(sessionMigrate.targetSessionDirectory(path.join(autoHome, 'sessions'), autoNewRoot, item.id)), false, 'no artifact is created under the new project bucket')
    const record = __testing.readSessionDirectoryState().sessions[item.id]
    assert.equal(record.path, autoNewRoot, 'every root and subagent session gets a directory record')
  }
  assert.equal(fs.existsSync(path.join(autoHome, 'workspace-tree', 'backups')), false, 'metadata rebind creates no session backups because no session file changed')
  const autoViews = await __testing.sessionViews(autoCtx)
  assert.equal(autoViews.length, 1)
  assert.equal(autoViews[0].cwd, autoOldRoot, 'raw DSH header remains the old path')
  assert.equal(autoViews[0].directory, autoNewRoot, 'tree grouping uses the plugin record')
  assert.equal((await recoverHomeRelocations(autoCtx)).applied.length, 0, 'recovery is idempotent')
  for (const item of autoFixtures) {
    assert.deepEqual(fs.readFileSync(path.join(item.dir, 'session.v4.jsonl.zstd')), item.bytes)
  }

  // Manual root rebind is metadata-only even with an active session and even
  // while the old directory still exists.
  const manualHome = path.join(sandbox, 'manual-home')
  const manualOldRoot = path.join(sandbox, 'old-manual', 'ProjectA')
  const manualNewRoot = path.join(sandbox, 'new-manual', 'ProjectA')
  fs.mkdirSync(manualHome, { recursive: true })
  fs.mkdirSync(manualOldRoot, { recursive: true })
  fs.mkdirSync(manualNewRoot, { recursive: true })
  process.env.DSH_HOME = manualHome
  const manualFixture = writeSyntheticArtifact(manualHome, 'session-manual-1', manualOldRoot)
  __testing.writeWorkspaces([{ id: 'ws-manual', title: '手动重绑', createdAt: '2026-01-01T00:00:00.000Z', directories: [{ path: manualOldRoot, addedAt: '2026-01-01T00:00:00.000Z' }] }])
  const manualItems = [{ sessionId: 'session-manual-1', cwd: manualOldRoot, running: true, agentAvailable: false }]
  const manualCtx = {
    get(key) {
      if (key === 'workspaceRegistry') return { list: () => [], async create() { return { id: 'native-manual', path: manualNewRoot } } }
      if (key === 'sessionController') return { async list() { return { items: manualItems } } }
      if (key === 'agents') return { get: () => undefined }
      return undefined
    },
    logger: { warn() {} },
  }
  assert.equal((await __testing.sessionViews(manualCtx))[0].directory, manualOldRoot)
  const manualResult = await relocateWorkspaceRoot(manualCtx, 'ws-manual', manualOldRoot, manualNewRoot)
  assert.equal(manualResult.metadataOnly, true)
  assert.deepEqual(manualResult.remappedSessions, ['session-manual-1'])
  assert.equal(fs.existsSync(manualFixture.dir), true, 'old DSH artifact remains untouched')
  assert.deepEqual(fs.readFileSync(path.join(manualFixture.dir, 'session.v4.jsonl.zstd')), manualFixture.bytes)
  assert.equal(fs.existsSync(sessionMigrate.targetSessionDirectory(path.join(manualHome, 'sessions'), manualNewRoot, 'session-manual-1')), false, 'rebind never moves DSH artifacts')
  assert.equal(__testing.readWorkspaces(manualCtx)[0].directories[0].path, manualNewRoot)
  assert.equal(__testing.readSessionDirectoryState().sessions['session-manual-1'].path, manualNewRoot)
  assert.equal((await __testing.sessionViews(manualCtx))[0].directory, manualNewRoot, 'UI grouping follows the plugin record after rebind')
  assert.equal((await relocateWorkspaceRoot(manualCtx, 'ws-manual', manualNewRoot, manualNewRoot)).metadataOnly, true, 'rebinding the same existing root is allowed to reconcile mismatches')
  assert.equal((await __testing.sessionViews(manualCtx))[0].directory, manualNewRoot)

  // A stale DSH header for a missing old directory is still shown directly
  // under the rebound root; a conflicting DSH list degrades instead of failing
  // the entire workspace tree.
  const fallbackHome = path.join(sandbox, 'fallback-home')
  const fallbackRoot = path.join(fallbackHome, 'workspace')
  fs.mkdirSync(fallbackRoot, { recursive: true })
  process.env.DSH_HOME = fallbackHome
  __testing.writeWorkspaces([{ id: 'ws-fallback', title: '根目录回退', createdAt: '2026-01-01T00:00:00.000Z', directories: [{ path: fallbackRoot, addedAt: '2026-01-01T00:00:00.000Z' }] }])
  const missingOldDirectory = path.join(sandbox, 'removed-old-home', 'workspace')
  const fallbackItems = [{ sessionId: 'session-mismatch', cwd: missingOldDirectory, updatedAt: 77, running: true, agentAvailable: true, origin: null }]
  const fallbackCtx = {
    get(key) {
      if (key === 'workspaceRegistry') return { list: () => [], archivedSessionIds: [] }
      if (key === 'sessionController') return { async list() { return { items: fallbackItems } } }
      return undefined
    },
    logger: { warn() {} },
  }
  const fallbackViews = await __testing.sessionViews(fallbackCtx)
  assert.equal(fallbackViews[0].cwd, missingOldDirectory)
  assert.equal(fallbackViews[0].directory, fallbackRoot, 'unmatched missing-directory session defaults to the root')
  assert.equal(__testing.readSessionDirectoryState().sessions['session-mismatch'].path, fallbackRoot)
  assert.equal((await relocateWorkspaceRoot(fallbackCtx, 'ws-fallback', fallbackRoot, fallbackRoot)).metadataOnly, true)
  assert.equal((await __testing.sessionViews(fallbackCtx))[0].directory, fallbackRoot)
  const brokenListCtx = {
    get(key) {
      if (key === 'workspaceRegistry') return { list: () => [], archivedSessionIds: [] }
      if (key === 'sessionController') return { async list() { throw new Error('session source headers conflict for session "synthetic"') } }
      if (key === 'sessionPersistence') return { async list() { return [{ header: { id: 'session-conflict-fallback', cwd: fallbackRoot, createdAt: 123, isSeeded: false } }] } }
      if (key === 'agents') return { get: () => undefined }
      if (key === 'sessions') return { get: () => undefined }
      return undefined
    },
    logger: { warn() {} },
  }
  const degradedViews = await __testing.sessionViews(brokenListCtx)
  assert.equal(degradedViews.length, 1)
  assert.equal(degradedViews[0].id, 'session-conflict-fallback')
  assert.equal(degradedViews[0].directory, fallbackRoot)

  // Changing a session's directory from the context menu is immediate and
  // metadata-only. It also drops obsolete offline jobs for that session.
  const liveHome = path.join(sandbox, 'live-home')
  const liveRoot = path.join(liveHome, 'workspace')
  const liveNested = path.join(liveRoot, 'manager')
  const liveOther = path.join(liveRoot, 'other')
  fs.mkdirSync(liveNested, { recursive: true })
  fs.mkdirSync(liveOther, { recursive: true })
  process.env.DSH_HOME = liveHome
  __testing.writeWorkspaces([{ id: 'ws-live', title: '实时切换', createdAt: '2026-01-01T00:00:00.000Z', directories: [{ path: liveRoot, addedAt: '2026-01-01T00:00:00.000Z' }] }])
  const liveOldCwd = path.join(sandbox, 'legacy-live-home', 'workspace')
  const liveFixture = writeSyntheticArtifact(liveHome, 'session-live-change', liveOldCwd)
  const liveItems = [{ sessionId: 'session-live-change', cwd: liveOldCwd, updatedAt: 88, running: false, agentAvailable: false, origin: null }]
  const liveCtx = {
    get(key) {
      if (key === 'workspaceRegistry') return { list: () => [], archivedSessionIds: [] }
      if (key === 'sessionController') return { async list() { return { items: liveItems } } }
      return undefined
    },
    logger: { warn() {} },
  }
  assert.equal((await __testing.sessionViews(liveCtx))[0].directory, liveRoot)
  const liveQueueFile = path.join(liveHome, 'workspace-tree', 'pending-relocations.json')
  fs.writeFileSync(liveQueueFile, JSON.stringify([
    { id: 'obsolete-session-job', kind: 'session', sessions: [{ sessionId: 'session-live-change', fromCwd: liveOldCwd, toCwd: liveNested }] },
    { id: 'other-session-job', kind: 'session', sessions: [{ sessionId: 'session-other', fromCwd: liveOther, toCwd: liveRoot }] },
    { id: 'workspace-job', kind: 'workspace-root', workspaceId: 'ws-a', sessions: [] },
  ], null, 2))
  const liveResult = await relocateSessionNow(liveCtx, 'session-live-change', liveNested)
  assert.equal(liveResult.metadataOnly, true)
  assert.equal(liveResult.from, liveRoot)
  assert.equal(liveResult.to, liveNested)
  assert.equal(liveResult.removedPendingJobs, 1)
  assert.equal(__testing.readSessionDirectoryState().sessions['session-live-change'].path, liveNested)
  const liveAfterMove = await __testing.sessionViews(liveCtx)
  assert.equal(liveAfterMove[0].directory, liveNested, 'session appears under the chosen directory immediately')
  assert.equal(liveAfterMove[0].cwd, liveOldCwd, 'raw DSH header is not rewritten')
  assert.deepEqual(fs.readFileSync(path.join(liveFixture.dir, 'session.v4.jsonl.zstd')), liveFixture.bytes, 'DSH artifact bytes are untouched')
  assert.equal(fs.existsSync(sessionMigrate.targetSessionDirectory(path.join(liveHome, 'sessions'), liveNested, 'session-live-change')), false)
  assert.deepEqual(JSON.parse(fs.readFileSync(liveQueueFile, 'utf8')).map(job => job.id), ['other-session-job', 'workspace-job'], 'only obsolete jobs for this session are removed')
  liveItems[0].running = true
  await assert.rejects(() => relocateSessionNow(liveCtx, 'session-live-change', liveOther), /正在运行/)
  assert.equal(__testing.readSessionDirectoryState().sessions['session-live-change'].path, liveNested, 'running session keeps its directory')
  liveItems[0].running = false
  await assert.rejects(() => relocateSessionNow(liveCtx, 'session-live-change', liveNested), /已经在该目录/)
  await assert.rejects(() => relocateSessionNow(liveCtx, 'session-live-change', sandbox), /不在任何已绑定/)
  await assert.rejects(() => relocateSessionNow(liveCtx, 'session-missing', liveOther), /不存在/)
  const liveBack = await relocateSessionNow(liveCtx, 'session-live-change', liveRoot)
  assert.equal(liveBack.from, liveNested)
  assert.equal(liveBack.to, liveRoot)
  assert.equal((await __testing.sessionViews(liveCtx))[0].directory, liveRoot)
  assert.deepEqual(fs.readFileSync(path.join(liveFixture.dir, 'session.v4.jsonl.zstd')), liveFixture.bytes)
  console.log('workspace-tree offline tests passed')
} finally {
  if (previousHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = previousHome
  fs.rmSync(sandbox, { recursive: true, force: true })
}
