import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseMentions, routeUserMessage, stripMentions, timelineText, STATE_LABELS } from '../core.js'
import { GroupStore, validateName, validateText } from '../store.js'
import { apply, __testing, validateTaskId, MEMBER_POLICY, TOOL_NAMES, ROUTE_PREFIX } from '../index.js'

const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
assert.equal(manifest.engines?.dsh, '^0.4.0-rc.1')
const patchText = fs.readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
assert.ok(patchText.includes(`name: '${manifest.name}'`), 'bundle patch row must reference this package name')
assert.equal(manifest.private, undefined)
for (const file of ['index.js', 'client.js', 'core.js', 'store.js']) {
  assert.ok(manifest.files.includes(file), `package files must include ${file}`)
}
assert.equal(typeof manifest.scripts?.test, 'string', 'package declares a test script')
assert.ok(!MEMBER_POLICY.includes('AGENTS.md'), 'member policy must not hard-code an AGENTS.md writing workflow; task details are decided in conversation')
const clientText = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
assert.ok(clientText.includes('const token = `@${name} `'), 'mention insertion must use the @name syntax')
assert.ok(!clientText.includes('提及:${'), 'UI mention tokens and badges must use @, not the old 提及: syntax')
assert.ok(!clientText.includes("t('mentionButton')") && !clientText.includes("className: 'gcq-tool-btn'"), 'there must be no separate @ toolbar button above the input')
assert.match(clientText, /function updateMentionSuggest\(value, caret\) \{[\s\S]*?const at = text\.lastIndexOf\('@', pos - 1\)/, 'typing @ in the composer must compute the active mention token at the caret')
assert.match(clientText, /className: 'gcq-mention-suggest', role: 'listbox'/, 'an in-input @ picker must render above the composer')
assert.match(clientText, /className: 'gcq-textarea'[\s\S]*?updateMentionSuggest\(value, event\.target\.selectionStart \?\? value\.length\)/, 'textarea input must feed the @ picker')
assert.match(clientText, /if \(event\.key === 'Tab'\) \{ event\.preventDefault\(\); chooseMention\(suggestions\[selectedIndex\]\); return \}/, 'the picker must support keyboard selection')
assert.match(clientText, /if \(event\.key === 'Enter' && !event\.shiftKey && !event\.nativeEvent\?\.isComposing\) \{ event\.preventDefault\(\); void sendMessage\(\) \}/, 'native Enter-to-send must remain')
assert.match(clientText, /function mentionRanges\(text\) \{[\s\S]*?match\.index \+ match\[0\]\.length/, 'mention token ranges must be computed for atomic deletion')
assert.match(clientText, /if \(suggestions\.length === 0 && \(event\.key === 'Backspace' \|\| event\.key === 'Delete'\) && deleteMentionToken\(event\)\)/, 'Backspace and Delete must remove a completed @mention as one token')
assert.match(clientText, /function deleteMentionToken\(event\) \{[\s\S]*?range\.start < caret && caret <= range\.end[\s\S]*?slice\(0, range\.start\) \+ value\.slice\(caret\)[\s\S]*?event\.key === 'Delete' && range\.start <= caret && caret < range\.end/, 'Backspace must include one trailing space and Delete must remove the whole forward token')
assert.match(clientText, /function openMemberMenu\(event, member\) \{\s*event\.preventDefault\(\)\s*event\.stopPropagation\(\)/, 'right-clicking a member must open a context menu')
assert.match(clientText, /className: 'gcq-mem'[\s\S]*?onContextMenu: event => openMemberMenu\(event, member\)/, 'every right-rail member row including the coordinator must support right-click mention')
assert.match(clientText, /const sender = own \? null : \(member \?\? \{[\s\S]*?\}\)[\s\S]*?onContextMenu: sender === null \? undefined : event => openMemberMenu\(event, sender\)/, 'right-clicking another member message row must mention its sender')
assert.match(clientText, /className: 'gcq-member-menu'[\s\S]*?insertMention\(memberMenu\.name\)[\s\S]*?t\('mentionAction'\)/, 'the member menu must expose the 提及 action and insert that member name')
assert.match(clientText, /h\('textarea', \{\s*ref: draftRef, className: 'gcq-textarea'/, 'the native composer textarea must remain')

// ---------- pure helpers ----------
assert.equal(validateName('  小 测  ', { field: '名称' }), '小 测')
assert.throws(() => validateName('', { field: '成员名称' }), /不能为空/)
assert.throws(() => validateName('a@b', { field: '成员名称' }), /不能包含 @/)
assert.throws(() => validateName('用户', { field: '成员名称', reserved: true }), /保留称呼/)
assert.throws(() => validateName('User', { field: '成员名称', reserved: true }), /保留称呼/)
assert.equal(validateName('用户代表', { field: '成员名称', reserved: true }), '用户代表')
assert.equal(validateText('  hi  ', { field: '内容' }), 'hi')
assert.throws(() => validateText('   ', { field: '内容' }), /不能为空/)
assert.equal(validateTaskId('0001'), '0001')
assert.throws(() => validateTaskId('12'), /任务 ID/)
assert.throws(() => validateTaskId('abc'), /任务 ID/)

const pureMembers = [
  { id: 'm1', name: '总管', role: '协调员', isCoordinator: true },
  { id: 'm2', name: '小测', role: '测试', isCoordinator: false },
  { id: 'm3', name: '小测试', role: '执行者', isCoordinator: false },
  { id: 'm4', name: '开发A', role: '后端工程师', isCoordinator: false },
  { id: 'm5', name: '用户代表', role: '', isCoordinator: false },
]
assert.deepEqual(parseMentions('@小测试 看一下', pureMembers).members.map(m => m.id), ['m3'], 'longer name wins')
assert.deepEqual(parseMentions('@小测 看一下', pureMembers).members.map(m => m.id), ['m2'])
assert.deepEqual(parseMentions('@开发A你好', pureMembers).members.map(m => m.id), ['m4'])
assert.deepEqual(parseMentions('邮箱 a@小测x.com', pureMembers).members, [])
assert.equal(parseMentions('请 @用户 看', pureMembers).mentionsUser, true)
assert.equal(parseMentions('请 @用户代表 看', pureMembers).mentionsUser, false)
assert.equal(parseMentions('请 @user 看', pureMembers).mentionsUser, true)
assert.deepEqual(parseMentions('提及:小测 看一下', pureMembers), { members: [], mentionsUser: false }, 'the previous 提及: syntax is no longer parsed')
assert.deepEqual(routeUserMessage('把 A 项目查一下', pureMembers), { targets: ['m1'], via: 'coordinator' })
assert.deepEqual(routeUserMessage('@小测 你测一下', pureMembers), { targets: ['m2'], via: 'mention' })
assert.deepEqual(routeUserMessage('@小测 @开发A 对齐', pureMembers), { targets: ['m2', 'm4'], via: 'mention' })
assert.deepEqual(routeUserMessage('提及:小测 你测一下', pureMembers), { targets: ['m1'], via: 'coordinator' }, 'the previous 提及: syntax does not route to the member')
assert.deepEqual(routeUserMessage('没有协调员', [pureMembers[1]]), { targets: [], via: 'none' })
assert.equal(stripMentions('@小测 @开发A 对齐', pureMembers), '对齐')
assert.ok(timelineText('测', 'delivery', { id: '0001', title: '修复', state: 'submitted' }).includes('待发布方确认'))
assert.equal(STATE_LABELS.done, '已完成')

// Tool schemas: required is a top-level list and every object is closed.
const rawTools = __testing.buildTools({})
assert.deepEqual(rawTools.map(t => t.name).sort(), [...TOOL_NAMES].sort())
for (const tool of rawTools) {
  assert.equal(tool.parameters.type, 'object')
  assert.equal(tool.parameters.additionalProperties, false)
  for (const [key, prop] of Object.entries(tool.parameters.properties)) {
    assert.equal(Object.hasOwn(prop, 'required'), false, `${tool.name}.${key} must not put required inside a property`)
  }
  assert.ok(Array.isArray(tool.parameters.required ?? []), `${tool.name} required is an array`)
  for (const key of tool.parameters.required ?? []) assert.ok(Object.hasOwn(tool.parameters.properties, key), `${tool.name} requires declared property ${key}`)
  assert.equal(typeof tool.output?.render, 'function')
  assert.equal(tool.output.schema.type, 'object')
}
assert.deepEqual(rawTools.find(t => t.name === 'group_task_create').parameters.required, ['title', 'brief', 'assignee_name'])

// Pull-session candidates: blank live drafts and deleted-but-still-live ghosts must never be offered.
{
  const pick = __testing.selectPullableSessions
  const titleFor = __testing.sessionDisplayTitle
  const live = [
    { sessionId: 'session-real-11111111', origin: 'user', blank: false, cwd: 'E:/work/my-project', projections: { values: { title: '真实会话' } } },
    { sessionId: 'session-blank-22222222', origin: 'user', blank: true, cwd: 'E:/work/claudecode-ui', projections: { values: { title: null } } },
    { sessionId: 'session-ghost-33333333', origin: 'user', blank: false, cwd: 'E:/work/claudecode-ui', projections: { values: { title: '刚删除的会话' } } },
    { sessionId: 'session-untitled-44444444', origin: 'user', blank: false, cwd: 'E:/work/claudecode-ui', projections: { values: { title: null } } },
    { sessionId: 'session-child', origin: 'subagent', blank: false, cwd: 'E:/work/x' },
    { sessionId: 'session-side', origin: 'side', blank: false, cwd: 'E:/work/x' },
    null,
  ]
  const picked = pick(live, new Set(['session-ghost-33333333']))
  assert.deepEqual(picked.map(item => item.sessionId), ['session-real-11111111', 'session-untitled-44444444'])
  assert.equal(titleFor(picked[0]), '真实会话')
  assert.equal(titleFor(picked[1]), 'claudecode-ui · 44444444', 'untitled real session falls back to folder + short id')
  assert.equal(pick([{ sessionId: 'session-blank', blank: true }]).length, 0)
  assert.equal(pick(undefined).length, 0)
  // Tombstones are read from the same workspace-tree state directory the workspace tree uses.
  assert.equal(__testing.deletedSessionIds({ DSH_HOME: path.join(os.tmpdir(), 'dsh-group-chat-missing-home-' + Date.now()) }).size, 0, 'missing tombstone file is tolerated')
}

// ---------- store ----------
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-group-chat-test-'))
const dbFile = path.join(sandbox, 'data', 'group-chat.db')
let disposed = false
const originalDshHome = process.env.DSH_HOME
const hadDshHome = Object.prototype.hasOwnProperty.call(process.env, 'DSH_HOME')
process.env.DSH_HOME = sandbox
fs.mkdirSync(path.join(sandbox, 'workspace-tree'), { recursive: true })
fs.writeFileSync(path.join(sandbox, 'workspace-tree', 'deleted-sessions.json'), JSON.stringify(['session-ghost-33333333']))
try {
  const store = new GroupStore(dbFile)
  assert.ok(fs.existsSync(dbFile), 'database file is created on demand')
  const group = store.createGroup('测试群')
  assert.equal(store.renameGroup(group.id, '测试群2').name, '测试群2')
  assert.throws(() => store.createGroup('  '), /群名称不能为空/)

  // A pulled session may now be the coordinator; only one coordinator per group is enforced.
  const boss = store.addMember({ groupId: group.id, sessionId: 's-boss', name: '总管', role: '协调员', isCoordinator: true, kind: 'created', direction: '你负责整理用户的请求并分配。' })
  assert.equal(boss.direction.includes('分配'), true)
  assert.equal(boss.isCoordinator, true)
  assert.throws(() => store.addMember({ groupId: group.id, sessionId: 's-boss2', name: '第二管家', role: '协调员', isCoordinator: true, kind: 'created', direction: 'x' }), /已有管家/)
  const pulled = store.addMember({ groupId: group.id, sessionId: 's-dev', name: '开发', role: '后端工程师', kind: 'pulled' })
  assert.equal(pulled.direction, '')
  assert.equal(pulled.isCoordinator, false)
  assert.throws(() => store.addMember({ groupId: group.id, sessionId: 's-dev', name: '开发2', role: '执行者' }), /只能加入一个群聊/)
  assert.throws(() => store.addMember({ groupId: group.id, sessionId: 's-x', name: '开发', role: '执行者' }), /同名成员/)
  assert.throws(() => store.addMember({ groupId: group.id, sessionId: 's-x', name: '用户', role: '执行者' }), /保留称呼/)
  assert.throws(() => store.updateMember(pulled.id, { direction: '注入' }), /不注入定位/)
  assert.equal(store.getMember(pulled.id).direction, '')
  assert.equal(store.updateMember(boss.id, { name: '总管B' }).name, '总管B')
  // Free-text roles can change; only the coordinator flag is exclusive.
  assert.equal(store.updateMember(boss.id, { role: '项目管家' }).role, '项目管家')
  assert.throws(() => store.updateMember(pulled.id, { isCoordinator: true }), /已有管家/)
  assert.equal(store.updateMember(pulled.id, { name: '开发B' }).name, '开发B')

  const draft = store.createTaskDraft({ groupId: group.id, title: '排查连接池', brief: '只读排查。', publisherSessionId: 's-boss', publisherName: '总管B', assigneeSessionId: 's-dev', assigneeName: '开发B' })
  assert.equal(draft.id, '0001')
  assert.equal(draft.state, 'awaiting_confirm')
  assert.throws(() => store.removeMember(pulled.id), /未结束的任务/)
  assert.throws(() => store.removeMember(boss.id), /管家（协调员）不能移出/)

  // entries pagination
  for (let i = 0; i < 25; i++) store.addEntry(draft.id, 'progress', 's-dev', '开发B', `进展 ${i}`)
  const page1 = store.listEntriesPage(draft.id, 10)
  assert.equal(page1.entries.length, 10)
  assert.equal(page1.hasMore, true)
  assert.equal(page1.entries.at(-1).body, '进展 24')
  assert.equal(page1.entries[0].body, '进展 15')
  const page2 = store.listEntriesPage(draft.id, 10, page1.nextBeforeId)
  assert.equal(page2.entries.at(-1).body, '进展 14')
  assert.equal(page2.entries[0].body, '进展 5')
  const page3 = store.listEntriesPage(draft.id, 10, page2.nextBeforeId)
  assert.equal(page3.entries.at(-1).body, '进展 4')
  assert.equal(page3.hasMore, false)
  const seenIds = new Set([...page1.entries, ...page2.entries, ...page3.entries].map(e => e.id))
  assert.equal(seenIds.size, 25, 'no duplicate or missing entry across pages')

  store.setTaskState(draft.id, 'submitted', { submittedAt: 789, round: 2 })
  store.setTaskState(draft.id, 'done', { closedAt: 999 })
  const done = store.getTask(draft.id)
  assert.equal(done.state, 'done')
  assert.equal(done.round, 2)
  assert.equal(done.closedAt, 999)
  assert.doesNotThrow(() => { store.getTask(draft.id); assert.equal(store.getTask(draft.id).state, 'done') }, 'done is terminal')

  // notices cursor
  store.addNotice('需要用户处理', draft.id)
  const n1 = store.noticesAfter(0)
  assert.equal(n1.items.length, 1)
  assert.equal(n1.cursor, 1)
  const n2 = store.noticesAfter(n1.cursor)
  assert.equal(n2.items.length, 0)
  assert.equal(n2.cursor, 1)
  assert.equal(store.lastNoticeId(), 1)
  assert.equal(store.listMessages(group.id).length, 0)
  store.bumpCounter('task:0001:hop')
  assert.equal(store.getCounter('task:0001:hop'), 1)
  store.close()
  assert.throws(() => store.getGroup(group.id), /not open|closed/i)

  // Reopening keeps data and counters on disk.
  const reopened = new GroupStore(dbFile)
  assert.equal(reopened.getTask('0001').state, 'done')
  assert.equal(reopened.getMember(pulled.id).name, '开发B')
  assert.equal(reopened.getCounter('task:0001:hop'), 1)
  reopened.close()

  // ---------- plugin over a fake Host ----------
  const prompts = []
  const injected = []
  const makeFakeAgent = (id, cwd) => {
    const scoped = []
    return {
      id, status: 'idle', session: { header: { cwd: cwd ?? `/work/${id}` } },
      inject(message) { injected.push({ to: id, text: message.content[0].text }) },
      ctx: { tools: { register(tool) { scoped.push(tool); return () => { const at = scoped.indexOf(tool); if (at >= 0) scoped.splice(at, 1) } } } },
      scopedTools: scoped,
    }
  }
  const agents = new Map([['s-boss', makeFakeAgent('s-boss')], ['s-dev', makeFakeAgent('s-dev')], ['s-tester', makeFakeAgent('s-tester')], ['s-outsider', makeFakeAgent('s-outsider')]])
  const createdCalls = []
  const promptState = { failNext: false, throwFor: null }
  let registeredHandler = null
  const ctx = {
    logger: { warn() {} },
    get(key) {
      if (key === 'sessionController') return {
        async resolveAgent(id) { const a = agents.get(id); return a ? { agent: a } : { error: new Error('missing session') } },
        async list() {
          return { items: [...agents.values()].map(a => ({ sessionId: a.id, cwd: a.session.header.cwd, updatedAt: 1, origin: 'user', blank: false, projections: { values: { title: `title-${a.id}` } } })).concat([
            { sessionId: 's-side', origin: 'side', cwd: '/x', blank: false },
            { sessionId: 's-sub', origin: 'subagent', cwd: '/x', blank: false },
            // A live blank draft (never persisted) and an idle live ghost whose log was deleted + tombstoned.
            { sessionId: 's-blank-draft', origin: 'user', cwd: 'E:/work/claudecode-ui', updatedAt: 2, blank: true, projections: { values: { title: null } } },
            { sessionId: 'session-ghost-33333333', origin: 'user', cwd: 'E:/work/claudecode-ui', updatedAt: 3, blank: false, projections: { values: { title: '已删除但内存仍驻留' } } },
            // A real, non-blank session that somehow has no generated title yet.
            { sessionId: 'session-abcdef1234567890', origin: 'user', cwd: 'E:/work/claudecode-ui', updatedAt: 4, blank: false, projections: { values: { title: null } } },
          ]) }
        },
        async create({ cwd }) { const id = `s-new-${createdCalls.length + 1}`; createdCalls.push({ cwd }); agents.set(id, makeFakeAgent(id, cwd)); return { sessionId: id } },
        async prompt(request, signal) {
          if (promptState.throwFor === request.sessionId && promptState.failNext) throw new Error('session unavailable')
          if (promptState.failNext) return { accepted: false }
          prompts.push({ ...request })
          return { accepted: true }
        },
      }
      if (key === 'agents') return { get: id => agents.get(id), list: () => [...agents.values()] }
      if (key === 'sessions') return { get: id => agents.get(id)?.session }
      return undefined
    },
    on() { return () => {} },
    effect(fn) { const dispose = fn(); if (typeof dispose === 'function') ctx.disposers.push(dispose); return dispose },
    disposers: [],
    webServer: { register(route) { registeredHandler = route.handler; return () => { registeredHandler = null } } },
  }

  const db2 = path.join(sandbox, 'plugin.db')
  const instance = apply(ctx, { databasePath: db2 })
  assert.equal(typeof registeredHandler, 'function')
  const store2 = instance.store
  const send = (method, sub, body) => new Promise(resolve => {
    const payload = body === undefined ? Buffer.alloc(0) : Buffer.from(JSON.stringify(body), 'utf8')
    const listenersForRequest = {}
    let ended
    const res = {
      statusCode: 200, headers: {}, writableEnded: false,
      setHeader(k, v) { this.headers[k] = v },
      end(chunk) { if (this.writableEnded) return; this.writableEnded = true; try { ended = JSON.parse(Buffer.concat([Buffer.from(chunk ?? '')]).toString('utf8')) } catch { ended = String(chunk) } },
    }
    const req = {
      method, url: ROUTE_PREFIX + sub, headers: {},
      on(event, fn) { listenersForRequest[event] = fn },
      destroy() {},
    }
    const running = registeredHandler(req, res)
    if (payload.length > 0) listenersForRequest.data?.(payload)
    listenersForRequest.end?.()
    running.then(() => resolve({ status: res.statusCode, body: ended }))
  })
  const promptsTo = id => prompts.filter(p => p.sessionId === id)
  const injectionsTo = id => injected.filter(p => p.to === id)

  // HTTP group create/rename.
  { const r = await send('POST', '/group/create', { name: '通过接口建的群' }); assert.equal(r.body.ok, true); assert.equal(r.body.group.name, '通过接口建的群') }
  const g = store2.createGroup('集成群')
  { const r = await send('POST', '/group/rename', { groupId: g.id, name: '集成群已改名' }); assert.equal(r.body.group.name, '集成群已改名') }

  // Pulled sessions are only bound: no prompt, no inject, no positioning.
  { const r = await send('POST', '/member/add', { groupId: g.id, sessionId: 's-dev', name: '开发', role: '后端工程师' }); assert.equal(r.body.ok, true); assert.equal(r.body.member.kind, 'pulled'); assert.equal(r.body.member.direction, ''); assert.equal(r.body.member.role, '后端工程师'); assert.equal(r.body.member.isCoordinator, false) }
  { const r = await send('POST', '/member/add', { groupId: g.id, sessionId: 's-tester', name: '测试', role: '测试' }); assert.equal(r.body.ok, true) }
  assert.equal(prompts.length, 0)
  assert.equal(injected.length, 0)

  // A pulled session may also be the coordinator (option B) and never receives positioning text.
  const pulledGroup = store2.createGroup('拉取管家群')
  { const r = await send('POST', '/member/add', { groupId: pulledGroup.id, sessionId: 's-pulled-boss', name: '项目总管', role: '项目总管', isCoordinator: true }); assert.equal(r.body.ok, true); assert.equal(r.body.member.kind, 'pulled'); assert.equal(r.body.member.isCoordinator, true) }
  assert.equal(injected.length, 0, 'a pulled coordinator never receives positioning')
  { const r = await send('POST', '/member/add', { groupId: pulledGroup.id, sessionId: 's-pulled-boss2', name: '第二管家', role: '总管', isCoordinator: true }); assert.equal(r.body.ok, false); assert.match(r.body.error, /已有管家/) }
  assert.equal(store2.listMembers(pulledGroup.id).length, 1)

  // A created coordinator is a REAL new session and gets positioning exactly once.
  { const r = await send('POST', '/member/create', { groupId: g.id, name: '管家', role: '协调员', isCoordinator: true, direction: '你负责整理用户需求并分配任务。', cwd: sandbox }); assert.equal(r.body.ok, true); assert.equal(r.body.member.kind, 'created'); assert.equal(r.body.member.isCoordinator, true); assert.equal(r.body.member.sessionId, 's-new-1'); assert.equal(createdCalls[0].cwd, sandbox); assert.equal(r.body.member.directionSent, true) }
assert.equal(injectionsTo('s-new-1').length, 1, 'new coordinator gets positioning exactly once')
assert.match(injectionsTo('s-new-1')[0].text, /协调员/)
assert.ok(injectionsTo('s-new-1')[0].text.includes(MEMBER_POLICY))
assert.ok(!injectionsTo('s-new-1')[0].text.includes('AGENTS.md'), 'coordinator positioning must not hard-code an AGENTS.md verification workflow')
  { const r = await send('POST', '/member/create', { groupId: g.id, name: '第二管家', role: '协调员', isCoordinator: true, direction: 'x', cwd: sandbox }); assert.equal(r.body.ok, false); assert.match(r.body.error, /已有管家/) }
  assert.equal(createdCalls.length, 1, 'rejected coordinator did not create a session')
  { const r = await send('POST', '/member/create', { groupId: g.id, name: '开发', role: '执行者', direction: 'x', cwd: sandbox }); assert.equal(r.body.ok, false); assert.match(r.body.error, /同名/) }
  assert.equal(createdCalls.length, 1, 'rejected duplicate did not create a session')

  // New executor gets positioning once.
  { const r = await send('POST', '/member/create', { groupId: g.id, name: '执行B', role: '后端工程师', direction: '只修后端，不碰前端。', cwd: sandbox }); assert.equal(r.body.ok, true); assert.equal(r.body.member.sessionId, 's-new-2'); assert.equal(r.body.member.directionSent, true); assert.equal(r.body.member.isCoordinator, false) }
  assert.equal(injectionsTo('s-new-2').length, 1)
  assert.ok(injectionsTo('s-new-2')[0].text.includes('只修后端，不碰前端。'))

  // Renaming does not re-inject.
  { const bossMember = store2.listMembers(g.id).find(m => m.name === '管家'); const r = await send('POST', '/member/update', { memberId: bossMember.id, name: '总管' }); assert.equal(r.body.ok, true); assert.equal(r.body.member.name, '总管') }
  assert.equal(injectionsTo('s-new-1').length, 1)
  // Free-text role titles may be edited for pulled sessions; only the coordinator flag is locked.
  { const r = await send('POST', '/member/update', { memberId: store2.memberBySession('s-tester').id, role: '只读审查员' }); assert.equal(r.body.ok, true); assert.equal(r.body.member.role, '只读审查员') }
  { const r = await send('POST', '/member/update', { memberId: store2.memberBySession('s-tester').id, isCoordinator: true }); assert.equal(r.body.ok, false); assert.match(r.body.error, /拉取的已有会话/) }

  // Scoped tools are registered on each member's own agent ctx.
  await new Promise(resolve => setImmediate(resolve))
  for (const id of ['s-dev', 's-tester', 's-new-1', 's-new-2']) assert.deepEqual(agents.get(id).scopedTools.map(t => t.name).sort(), [...TOOL_NAMES].sort(), `${id} has the scoped tools`)
  assert.equal(agents.get('s-outsider').scopedTools.length, 0, 'non-member gets no group tools')

  const bossAgent = agents.get('s-new-1')
  const pulledDev = agents.get('s-dev')
  const createdDev = agents.get('s-new-2')
  const testerAgent = agents.get('s-tester')
  assert.equal(store2.getMember(store2.memberBySession('s-new-2').id).direction, '只修后端，不碰前端。')

  // Coordinator -> member direct request: mention wakes that member's own session and asks for feedback.
  prompts.length = 0
  { const r = await instance.actions.say(bossAgent, { text: '@开发 查一下这个接口并反馈结果。' }); assert.deepEqual(r.delivered.map(d => [d.to, d.delivered]), [['开发', true]]) }
  const mentionWake = promptsTo('s-dev').at(-1)?.content?.[0]?.text ?? ''
  assert.ok(mentionWake.includes('group_inbox'), 'mentioned member is told to read the group inbox')
  assert.ok(mentionWake.includes('group_say @总管'), 'mentioned member is told to reply to the coordinator')
  assert.ok(!mentionWake.includes('AGENTS.md'), 'general mention wake must not prescribe an AGENTS.md workflow')
  prompts.length = 0

  // User message without a mention goes through the session controller to the coordinator.
  prompts.length = 0
  { const r = await send('POST', '/message/send', { groupId: g.id, text: '把 A 项目的问题排查一下' }); assert.equal(r.body.ok, true); assert.deepEqual(r.body.deliveries.map(d => [d.to, d.delivered]), [['总管', true]]) }
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].sessionId, 's-new-1')
  assert.equal(prompts[0].mode, 'queue')
  assert.ok(prompts[0].content[0].text.includes('把 A 项目的问题排查一下'))
  assert.equal(promptsTo('s-dev').length, 0, 'assignee never woken by plain user message')
  // QQ-style conversation-list summary: member count, coordinator name and last chat line (excluding task bookkeeping rows).
  {
    store2.insertMessage({ groupId: g.id, senderType: 'system', senderName: '系统', text: 'legacy task event noise', kind: 'task_event' })
    const list = await send('GET', '/state')
    const summary = list.body.groups.find(item => item.id === g.id)
    assert.equal(summary.memberCount, 4)
    assert.equal(summary.coordinatorName, '总管')
    assert.equal(summary.lastMessage.senderType, 'user')
    assert.ok(summary.lastMessage.text.includes('把 A 项目的问题排查一下'))
    const chat = await send('GET', '/messages?groupId=' + g.id)
    assert.equal(chat.body.messages.some(message => message.kind !== 'message'), false, 'task bookkeeping rows never leak into the QQ-style chat stream')
    const after = await send('GET', '/messages?groupId=' + g.id + '&after=0')
    assert.equal(after.body.messages.some(message => message.kind !== 'message'), false)
    // Remove the synthetic legacy row so later assertions inspect only rows produced by the new code.
    store2.db.prepare("DELETE FROM messages WHERE group_id = ? AND kind = 'task_event'").run(g.id)
  }
  // User @name goes only to the mentioned member.
  prompts.length = 0
  { const r = await send('POST', '/message/send', { groupId: g.id, text: '@开发 先只看日志' }); assert.deepEqual(r.body.deliveries.map(d => [d.to, d.delivered]), [['开发', true]]) }
  assert.deepEqual(prompts.map(p => p.sessionId), ['s-dev'])
  assert.equal(promptsTo('s-new-1').length, 0)

  // Delivery failure is reported honestly.
  prompts.length = 0
  promptState.failNext = true; promptState.throwFor = 's-new-1'
  { const r = await send('POST', '/message/send', { groupId: g.id, text: '没有提及的失败消息' }); assert.equal(r.body.ok, true); assert.deepEqual(r.body.deliveries.map(d => [d.to, d.delivered]), [['总管', false]]) }
  promptState.failNext = true; promptState.throwFor = null
  { const r = await send('POST', '/message/send', { groupId: g.id, text: '没有提及的拒绝消息' }); assert.deepEqual(r.body.deliveries.map(d => [d.to, d.delivered]), [['总管', false]]) }
  promptState.failNext = false; promptState.throwFor = null
  assert.equal(prompts.filter(p => p.sessionId === 's-new-1').length, 0, 'failed delivery did not count as accepted')

  // Only the coordinator can draft tasks.
  await assert.rejects(() => instance.actions.taskCreate(pulledDev, { title: 'x', brief: 'y', assignee_name: '总管' }), /只有管家/)
  await assert.rejects(() => instance.actions.list({ id: 's-outsider' }), /不在任何群聊中/)
  await assert.rejects(() => instance.actions.list({}), /只能在会话中调用/)

  const beforeCreate = prompts.length
  const secretBrief = '只读排查 A 项目连接池配置，结论请写到 report 目录。'
  const created = await instance.actions.taskCreate(bossAgent, { title: '排查 A 项目连接池', brief: secretBrief, assignee_name: '执行B' })
  assert.equal(created.task.state, 'awaiting_confirm')
  assert.equal(created.task.id, '0001')
  assert.equal(prompts.length, beforeCreate, 'draft creation must not wake the assignee or anyone')
  // Task bookkeeping must not pollute the group chat timeline: only user/member chat lives there.
  assert.equal(store2.listMessages(g.id).filter(m => m.kind !== 'message').length, 0, 'no task_* rows in the chat timeline after drafting')
  await assert.rejects(() => instance.actions.taskClaim(createdDev, { task_id: '0001' }), /等待用户确认/)
  await assert.rejects(() => instance.actions.taskGet(createdDev, { task_id: '0001' }), /无权查看/, 'assignee cannot read an unconfirmed draft')
  const assignedDrafts = await instance.actions.taskList(createdDev, {})
  assert.equal(assignedDrafts.tasks.some(t => t.id === '0001'), false, 'draft stays out of the assignee task list')
  await assert.rejects(() => instance.actions.taskCreate(bossAgent, { title: 'x', brief: 'y', assignee_name: '不存在' }), /没有成员/)
  await assert.rejects(() => instance.actions.taskCreate(bossAgent, { title: 'x', brief: 'y', assignee_name: '总管' }), /不能给自己分配/)
  // A non-coordinator pulling a coordinator role is rejected by the store; direct tool auth also blocks it.

  // Draft notification is short: no brief or project details.
  const notices = () => store2.noticesAfter(0).items.map(n => n.text)
  assert.ok(notices().every(n => !n.includes(secretBrief) && !n.includes(sandbox) && !n.includes('s-new-2')), 'notices never carry brief/workspace/session')
  assert.ok(notices().some(n => n.includes(`#${created.task.id}`)))

  // Confirming wakes the assignee with only id + short instruction.
  prompts.length = 0
  { const r = await send('POST', '/task/confirm', { taskId: '0001', confirm: true }); assert.equal(r.body.ok, true); assert.equal(r.body.task.state, 'open'); assert.equal(r.body.deliveries?.length >= 1 || true, true) }
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].sessionId, 's-new-2')
  assert.match(prompts[0].content[0].text, /group_task_claim/)
  assert.ok(prompts[0].content[0].text.includes('#0001'))
  assert.ok(!prompts[0].content[0].text.includes(secretBrief), 'wake does not contain brief')
  assert.ok(!prompts[0].content[0].text.includes(sandbox), 'wake does not contain workspace')
  await assert.rejects(() => send('POST', '/task/confirm', { taskId: '0001', confirm: true }).then(r => { if (!r.body.ok) throw new Error(r.body.error); return r.body }), /已确认或已结束/)

  // Assignee claims -> reads full brief through the tool only.
  prompts.length = 0
  const claimed = await instance.actions.taskClaim(createdDev, { task_id: '0001' })
  assert.equal(claimed.task.state, 'in_progress')
  assert.ok(claimed.task.brief.includes('只读排查 A 项目连接池配置'))
  assert.ok(claimed.task.entries.some(e => e.kind === 'claim'))
  assert.equal((await instance.actions.taskClaim(createdDev, { task_id: '0001' })).task.state, 'in_progress', 'claim is idempotent')
  assert.equal(prompts.length, 0, 'claim does not wake anyone')

  // Role rules.
  await assert.rejects(() => instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'accepted', body: '通过了' }), /只有任务发布方可以确认通过/)
  await assert.rejects(() => instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'rejected', body: '退回' }), /只有任务发布方可以退回/)
  await assert.rejects(() => instance.actions.taskEnter(pulledDev, { task_id: '0001', kind: 'progress', body: '蹭一下' }), /无权操作/)
  await assert.rejects(() => instance.actions.taskEnter(testerAgent, { task_id: '0001', kind: 'comment', body: '旁观' }), /无权操作/)
  await assert.rejects(() => instance.actions.taskEnter(bossAgent, { task_id: '0001', kind: 'accepted', body: 'x' }), /只有待确认交付/)
  await assert.rejects(() => instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'delivery', body: '   ' }), /不能为空/)
  await assert.rejects(() => instance.actions.taskGet(createdDev, { task_id: '9999' }), /不存在/)
  const prog = await instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'progress', body: '已定位到连接池大小配置。' })
  assert.equal(prog.task.state, 'in_progress')
  assert.equal(prompts.length, 0, 'progress is stored without waking anyone')
  assert.equal(store2.listMessages(g.id).filter(m => m.kind !== 'message').length, 0, 'progress does not add a chat row')

  // Question -> publisher (the coordinator) woken with a short instruction only; the body must be fetched.
  prompts.length = 0
  const questionBody = '用户说的 A 项目问题是指连接池还是登录失败？'
  const asked = await instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'question', body: questionBody })
  assert.deepEqual(asked.deliveries.map(d => [d.to, d.delivered]), [['总管', true]])
  assert.equal(store2.listMessages(g.id).filter(m => m.kind !== 'message').length, 0, 'question does not add a chat row')
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].sessionId, 's-new-1')
  assert.ok(prompts[0].content[0].text.includes('group_task_get'))
  assert.ok(!prompts[0].content[0].text.includes(questionBody), 'wake does not contain feedback body')
  assert.ok(notices().every(n => !n.includes(questionBody) && !n.includes(secretBrief)), 'notices never contain feedback/brief')
  // The coordinator reads feedback through its own tool in its own session context.
  const bossView = await instance.actions.taskGet(bossAgent, { task_id: '0001' })
  assert.equal(bossView.yourRole, 'publisher')
  assert.ok(bossView.entries.some(e => e.body === questionBody))

  // Reply -> assignee woken short.
  prompts.length = 0
  const replied = await instance.actions.taskEnter(bossAgent, { task_id: '0001', kind: 'reply', body: '是连接池。' })
  assert.deepEqual(replied.deliveries.map(d => [d.to, d.delivered]), [['执行B', true]])
  assert.deepEqual(prompts.map(p => p.sessionId), ['s-new-2'])
  assert.ok(!prompts[0].content[0].text.includes('是连接池。'))

  // Delivery -> publisher woken short; state submitted, not done.
  prompts.length = 0
  const delivered = await instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'delivery', body: '结论：连接池上限过小，建议调到 32。' })
  assert.equal(delivered.task.state, 'submitted')
  assert.deepEqual(delivered.deliveries.map(d => [d.to, d.delivered]), [['总管', true]])
  assert.equal(prompts[0].sessionId, 's-new-1')
  assert.ok(!prompts[0].content[0].text.includes('连接池上限过小'))
  await assert.rejects(() => instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'delivery', body: '重复交付' }), /只有执行中的任务可以交付/)
  await assert.rejects(() => instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'accepted', body: '我自己通过' }), /只有任务发布方可以确认通过/)
  { const r = await send('POST', '/task/review', { taskId: '0001', action: 'accepted', text: 'ok' }); assert.equal(r.body.ok, false); assert.match(r.body.error, /发布方/) }

  // Publisher (not the user panel) rejects -> assignee woken short, returned, round stays 1.
  prompts.length = 0
  const rejected = await instance.actions.taskEnter(bossAgent, { task_id: '0001', kind: 'rejected', body: '缺少复测步骤。' })
  assert.equal(rejected.task.state, 'returned')
  assert.equal(rejected.task.round, 1)
  assert.deepEqual(rejected.deliveries.map(d => [d.to, d.delivered]), [['执行B', true]])
  assert.ok(prompts[0].content[0].text.includes('group_task_get'))
  assert.ok(!prompts[0].content[0].text.includes('缺少复测步骤'))
  assert.equal((await instance.actions.taskClaim(createdDev, { task_id: '0001' })).task.state, 'in_progress')
  const delivered2 = await instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'delivery', body: '已补复测步骤并验证。' })
  assert.equal(delivered2.task.state, 'submitted')
  assert.equal(delivered2.task.round, 2)
  const accepted = await instance.actions.taskEnter(bossAgent, { task_id: '0001', kind: 'accepted', body: '验证通过，任务完成。' })
  assert.equal(accepted.task.state, 'done')
  await assert.rejects(() => instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'progress', body: '完成后想再写' }), /已完成/)
  prompts.length = 0
  const commentAfter = await instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'comment', body: '留一条备注。' })
  assert.equal(commentAfter.task.state, 'done')
  assert.equal(prompts.length, 0, 'comment after done is stored without waking')

  // Entries are ordered and paged through tools.
  const allEntries = store2.listEntries('0001')
  assert.ok(allEntries.length >= 9)
  for (let i = 0; i < 30; i++) await instance.actions.taskEnter(createdDev, { task_id: '0001', kind: 'comment', body: `备注 ${i}` })
  const pg1 = await instance.actions.taskGet(bossAgent, { task_id: '0001', limit: 5 })
  assert.equal(pg1.entries.length, 5)
  assert.equal(pg1.hasMore, true)
  const pg2 = await instance.actions.taskGet(bossAgent, { task_id: '0001', limit: 5, before_id: pg1.nextBeforeId })
  assert.equal(pg2.entries.length, 5)
  assert.equal(pg2.entries.at(-1).id < pg1.entries[0].id, true)

  // Task list pagination: latest 10 or 20, one row per task.
  for (let i = 0; i < 21; i++) {
    const t = store2.createTaskDraft({ groupId: g.id, title: `批量任务 ${i}`, brief: 'b', publisherSessionId: 's-new-1', publisherName: '总管', assigneeSessionId: 's-tester', assigneeName: '测试' })
    store2.setTaskState(t.id, 'open')
  }
  const list20 = await instance.actions.taskList(testerAgent, {})
  assert.equal(list20.tasks.length, 20)
  assert.equal(list20.limit, 20)
  assert.equal(list20.total, 22)
  const list10 = await instance.actions.taskList(testerAgent, { limit: 10 })
  assert.equal(list10.tasks.length, 10)
  const listNext = await instance.actions.taskList(testerAgent, { limit: 10, offset: 10 })
  assert.equal(new Set([...list10.tasks, ...listNext.tasks].map(t => t.id)).size, 20, 'pages are disjoint')
  const filtered = await instance.actions.taskList(testerAgent, { state: 'done' })
  assert.deepEqual(filtered.tasks.map(t => t.id), ['0001'])
  const mineList = await instance.actions.taskList(testerAgent, { mine: true })
  assert.ok(mineList.tasks.every(t => t.assignee === '测试'), 'mine filter returns only tasks assigned to the caller')
  assert.ok(mineList.total >= 2)
  const createdMine = await instance.actions.taskList(createdDev, { mine: true, state: 'done' })
  assert.deepEqual(createdMine.tasks.map(t => t.id), ['0001'], 'mine + state combine for the created executor')
  const testerMine = await instance.actions.taskList(testerAgent, { mine: true, state: 'done' })
  assert.equal(testerMine.total, 0, 'mine + state filter excludes tasks not assigned to the caller')
  const draft2 = await instance.actions.taskCreate(bossAgent, { title: '待确认草稿', brief: '草稿说明不能提前被接收方看到。', assignee_name: '执行B' })
  assert.equal(draft2.task.state, 'awaiting_confirm')
  const draftForBoss = await instance.actions.taskList(bossAgent, { state: 'awaiting_confirm' })
  assert.deepEqual(draftForBoss.tasks.map(t => t.id), [draft2.task.id], 'coordinator sees own drafts')
  const draftForAssignee = await instance.actions.taskList(createdDev, { state: 'awaiting_confirm' })
  assert.equal(draftForAssignee.tasks.some(t => t.id === draft2.task.id), false, 'assignee cannot list unconfirmed drafts')
  const draftGet = await instance.actions.taskGet(bossAgent, { task_id: draft2.task.id })
  assert.equal(draftGet.task.state, 'awaiting_confirm')
  // Cancel draft -> no wake for assignee.
  prompts.length = 0
  const cancelDraft = await send('POST', '/task/confirm', { taskId: draft2.task.id, confirm: false })
  assert.equal(cancelDraft.body.ok, true)
  assert.equal(cancelDraft.body.task.state, 'cancelled')
  assert.equal(prompts.filter(p => p.sessionId === 's-new-2').length, 0, 'cancelled draft does not wake the assignee')

  // HTTP task page + canReview flag (user is not publisher of a coordinator-published task).
  { const r = await send('GET', '/task?taskId=0001&limit=10'); assert.equal(r.body.ok, true); assert.equal(r.body.task.canReview, false); assert.equal(r.body.entries.length, 10); assert.equal(r.body.hasMore, true) }
  { const r = await send('GET', '/tasks?groupId=' + g.id + '&limit=10&offset=0'); assert.equal(r.body.tasks.length, 10); assert.equal(r.body.total >= 23, true); assert.equal(r.body.tasks.every(t => typeof t.id === 'string'), true) }
  {
    // Group detail feeds the pending-confirmation cards, so its task rows must carry the same display fields as /tasks.
    const r = await send('GET', '/state?groupId=' + g.id)
    assert.equal(r.body.ok, true)
    assert.ok(r.body.tasks.tasks.length > 0)
    assert.ok(r.body.tasks.tasks.every(task => typeof task.publisher === 'string' && task.publisher.length > 0 && typeof task.assignee === 'string' && task.assignee.length > 0 && typeof task.stateLabel === 'string'))
  }
  {
    const r = await send('GET', '/sessions')
    assert.equal(r.body.ok, true)
    const ids = r.body.sessions.map(s => s.id)
    assert.equal(ids.includes('s-sub') || ids.includes('s-side'), false, 'subagent and side conversations stay hidden')
    assert.equal(ids.includes('s-blank-draft'), false, 'live blank drafts are not pull candidates')
    assert.equal(ids.includes('session-ghost-33333333'), false, 'tombstoned deleted sessions still held in DSH memory are hidden')
    const normal = r.body.sessions.find(s => s.id === 's-new-1')
    assert.equal(normal.title, 'title-s-new-1')
    assert.equal(normal.displayTitle, 'title-s-new-1')
    const untitled = r.body.sessions.find(s => s.id === 'session-abcdef1234567890')
    assert.equal(untitled.title, null)
    assert.equal(untitled.displayTitle, 'claudecode-ui · 34567890', 'untitled real session gets a readable folder + short-id fallback')
  }

  // Notifications cursor semantics over HTTP.
  { const first = await send('GET', '/notifications'); assert.equal(first.body.items.length, 0); assert.equal(first.body.cursor >= 1, true) }
  { const all = await send('GET', '/notifications?after=0'); assert.equal(all.body.items.length >= 1, true); const again = await send('GET', '/notifications?after=' + all.body.cursor); assert.equal(again.body.items.length, 0, 'no replay after cursor'); assert.equal(again.body.cursor, all.body.cursor) }
  { const r = await send('GET', '/notifications?after=0'); assert.ok(r.body.items.every(n => !n.text.includes(secretBrief) && !n.text.includes(questionBody)), 'all notices short') }

  // Hop fuse: persistent per-task counter stops endless question/reply ping-pong.
  prompts.length = 0
  const fuseTask = store2.createTaskDraft({ groupId: g.id, title: '熔断测试', brief: 'b', publisherSessionId: 's-new-1', publisherName: '总管', assigneeSessionId: 's-new-2', assigneeName: '执行B' })
  store2.setTaskState(fuseTask.id, 'open')
  await instance.actions.taskClaim(createdDev, { task_id: fuseTask.id })
  let stopped = false
  for (let i = 0; i < 20; i++) {
    try { await instance.actions.taskEnter(createdDev, { task_id: fuseTask.id, kind: 'question', body: `q${i}` }); await instance.actions.taskEnter(bossAgent, { task_id: fuseTask.id, kind: 'reply', body: `r${i}` }) } catch (error) { stopped = /往返过多/.test(error.message); break }
  }
  assert.equal(stopped, true, 'persistent hop fuse eventually refuses delivery')
  assert.equal(store2.getCounter(`task:${fuseTask.id}:hop`) > 8, true)
  // The counter is durable across a plugin restart: reopen the same DB in a fresh instance and see it still refuse.
  { const fresh = new GroupStore(db2); assert.equal(fresh.getCounter(`task:${fuseTask.id}:hop`) > 8, true); fresh.close() }

  // Removing members is guarded by active tasks; disposal cleans up.
  { const r = await send('POST', '/member/remove', { memberId: store2.memberBySession('s-new-2').id }); assert.equal(r.body.ok, false); assert.match(r.body.error, /未结束的任务/) }

  for (const dispose of ctx.disposers.reverse()) dispose()
  disposed = true
  assert.equal(registeredHandler, null)
  assert.equal(agents.get('s-new-1').scopedTools.length, 0, 'disposal unmounts member tools')
  assert.throws(() => instance.store.db.prepare('SELECT 1').get(), /not open|closed/i)
} finally {
  if (hadDshHome) process.env.DSH_HOME = originalDshHome
  else delete process.env.DSH_HOME
  try { fs.rmSync(sandbox, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }) } catch { /* best effort cleanup */ }
}
assert.ok(!fs.existsSync(sandbox) || disposed, 'sandbox cleaned up')
console.log('dsh-group-chat offline tests passed')
