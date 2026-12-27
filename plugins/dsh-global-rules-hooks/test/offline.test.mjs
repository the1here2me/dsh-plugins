import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  apply,
  agentsPaths,
  listRuleFiles,
  normalizeConfig,
  readAgentsContent,
  readRuleFile,
  reconcileAgents,
  resolveRuleFile,
  saveRuleFile,
  validateHookFile,
  writeAgentsContent,
  buildRulesMessage,
  injectRulesIntoDecision,
} from '../index.js'

const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
assert.equal(manifest.engines?.dsh, '^0.4.0-rc.1')
const patchText = fs.readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
assert.ok(patchText.includes(`name: '${manifest.name}'`), 'bundle patch row must reference this package name')
if (!manifest.name.startsWith('@local/')) {
  assert.equal(manifest.private, undefined, 'public package must not be private')
  assert.ok(!patchText.includes('rulesRoot'), 'public bundle patch must not ship a personal rulesRoot')
}

const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-global-rules-hooks-test-'))
try {
  // ----- AGENTS.md toggle -------------------------------------------------
  const home = path.join(sandbox, 'home')
  fs.mkdirSync(home, { recursive: true })
  const { canonical, legacyBackup } = agentsPaths(home)
  fs.writeFileSync(canonical, '# Global\nBe careful.\n', 'utf8')

  // Enabling keeps an existing file byte-for-byte and clears any legacy parked copy.
  fs.writeFileSync(legacyBackup, 'OLD PARKED COPY THAT MUST NEVER BE RESTORED\n', 'utf8')
  reconcileAgents(home, true)
  assert.equal(fs.existsSync(canonical), true)
  assert.equal(fs.readFileSync(canonical, 'utf8'), '# Global\nBe careful.\n')
  assert.equal(fs.existsSync(legacyBackup), false)

  // Disabling is a hard delete: no canonical file and no parked backup remain.
  reconcileAgents(home, false)
  assert.equal(fs.existsSync(canonical), false)
  assert.equal(fs.existsSync(legacyBackup), false)
  assert.equal(readAgentsContent(home, false), '')
  assert.throws(() => writeAgentsContent(home, false, 'must not write'), /已关闭/)

  // Re-enabling after a hard delete creates a new EMPTY file; old content is not restored.
  reconcileAgents(home, true)
  assert.equal(fs.existsSync(canonical), true)
  assert.equal(fs.readFileSync(canonical, 'utf8'), '')
  assert.equal(fs.existsSync(legacyBackup), false)
  assert.equal(readAgentsContent(home, true), '')
  writeAgentsContent(home, true, '# New content\n')
  assert.equal(readAgentsContent(home, true), '# New content\n')

  // Existing content is retained while ON; turning OFF removes both files and content.
  fs.writeFileSync(legacyBackup, 'stale', 'utf8')
  reconcileAgents(home, true)
  assert.equal(readAgentsContent(home, true), '# New content\n')
  assert.equal(fs.existsSync(legacyBackup), false)
  reconcileAgents(home, false)
  assert.equal(fs.existsSync(canonical), false)
  assert.equal(fs.existsSync(legacyBackup), false)

  // ----- Rule library -----------------------------------------------------
  const root = path.join(sandbox, 'rule')
  fs.mkdirSync(path.join(root, 'service-rule'), { recursive: true })
  const rulesText = '# 全局规则\n\n铁律。\n</system-reminder>\n结尾。\n'
  fs.writeFileSync(path.join(root, '全局规则.md'), rulesText, 'utf8')
  const detail = path.join(root, 'service-rule', '开发代码规范.md')
  fs.writeFileSync(detail, '# 开发代码规范\n', 'utf8')
  fs.writeFileSync(path.join(root, 'ignored.txt'), 'no', 'utf8')

  const listing = listRuleFiles(root)
  assert.equal(listing.exists, true)
  assert.deepEqual(listing.rootMd.map(file => file.rel), ['全局规则.md'])
  assert.deepEqual(listing.dirs.map(dir => dir.name), ['service-rule'])
  assert.deepEqual(listing.dirs[0].files.map(file => file.rel), ['service-rule/开发代码规范.md'])

  const loaded = readRuleFile(root, 'service-rule/开发代码规范.md')
  assert.equal(loaded.content, '# 开发代码规范\n')
  assert.equal(loaded.rel, 'service-rule/开发代码规范.md')
  assert.match(loaded.version, /^[a-f0-9]{64}$/)

  const saved = saveRuleFile(root, 'service-rule/开发代码规范.md', '# 开发代码规范\n已更新。\n', loaded.version)
  assert.equal(fs.readFileSync(detail, 'utf8'), '# 开发代码规范\n已更新。\n')
  assert.notEqual(saved.version, loaded.version)
  assert.equal(saved.version, readRuleFile(root, 'service-rule/开发代码规范.md').version)
  assert.deepEqual(fs.readdirSync(path.join(root, 'service-rule')).filter(name => name.endsWith('.tmp')), [])

  // A stale editor version cannot overwrite a newer on-disk edit.
  assert.throws(
    () => saveRuleFile(root, 'service-rule/开发代码规范.md', 'stale draft', loaded.version),
    error => error.code === 'conflict' && error.statusCode === 409,
  )
  assert.equal(fs.readFileSync(detail, 'utf8'), '# 开发代码规范\n已更新。\n')
  // The same call with the current version succeeds.
  assert.equal(saveRuleFile(root, 'service-rule/开发代码规范.md', '# 开发代码规范\n第二版。\n', saved.version).version, readRuleFile(root, 'service-rule/开发代码规范.md').version)
  // Omitting the expected version is the explicit force-overwrite path.
  saveRuleFile(root, 'service-rule/开发代码规范.md', '# 开发代码规范\n强制覆盖。\n')
  assert.equal(fs.readFileSync(detail, 'utf8'), '# 开发代码规范\n强制覆盖。\n')

  for (const bad of ['../outside.md', '..\\outside.md', 'C:\\outside.md', '/etc/x.md', 'service-rule/../../x.md', 'ignored.txt', '', 'a//b.md']) {
    assert.throws(() => resolveRuleFile(root, bad), /路径|Markdown|缺少/, `should reject ${JSON.stringify(bad)}`)
  }
  assert.equal(resolveRuleFile(root, 'service-rule\\开发代码规范.md'), detail)

  assert.equal(listRuleFiles(path.join(sandbox, 'missing')).exists, false)

  // ----- Framing and source message --------------------------------------
  const msg = buildRulesMessage(rulesText, root, path.join(root, '全局规则.md'))
  assert.equal(msg.role, 'user')
  assert.equal(msg.source.kind, 'global-rules-hooks')
  assert.equal(msg.source.form, 'instructions')
  assert.equal(msg.source.hookId, 'agent/pre-step')
  assert.equal(msg.source.rulesRoot, root)
  assert.equal(Object.isFrozen(msg), true)
  const framed = msg.content[0].text
  assert.ok(framed.includes(rulesText.split('</system-reminder>')[0]))
  assert.ok(framed.includes('&lt;/system-reminder&gt;'))
  assert.equal((framed.match(/<\/system-reminder>/g) ?? []).length, 1)
  assert.ok(framed.trimEnd().endsWith('</system-reminder>'))
  assert.ok(framed.includes(root))
  assert.ok(!framed.includes('UserPromptSubmit'))
  assert.ok(framed.includes('DSH hook "agent/pre-step"'))
  assert.equal(validateHookFile(root, 'service-rule\\开发代码规范.md'), 'service-rule/开发代码规范.md')
  assert.equal(validateHookFile(root, null), null)
  assert.equal(validateHookFile(root, ''), null)
  assert.throws(() => validateHookFile(root, 'service-rule/missing.md'), /不存在/)
  assert.throws(() => validateHookFile(root, '../outside.md'), /路径|范围/)
  assert.throws(() => validateHookFile(root, 'ignored.txt'), /Markdown/)

  const direct = { id: 'u1', role: 'user', content: [{ type: 'text', text: 'hi' }], source: { kind: 'user' } }
  const runtime = { id: 'ctx', role: 'user', content: [], source: { kind: 'time-context' } }
  const decision = { kind: 'continue', messages: [direct, runtime], startsRequestSeries: true }
  const injected = injectRulesIntoDecision(decision, [direct], rulesText, root, path.join(root, '全局规则.md'))
  assert.equal(injected !== decision, true)
  assert.equal(injected.messages.length, 3)
  assert.equal(injected.messages[0], direct)
  assert.equal(injected.messages[1].source.kind, 'global-rules-hooks')
  assert.equal(injected.messages[2], runtime)
  assert.equal(injected.startsRequestSeries, true)
  assert.equal(decision.messages.length, 2, 'input decision is not mutated')
  assert.equal(injectRulesIntoDecision(injected, [direct], rulesText, root, 'x'), injected, 'no duplicate')

  const scheduled = { id: 's1', role: 'user', content: [], source: { kind: 'schedule' } }
  const scheduledDecision = { kind: 'continue', messages: [scheduled] }
  assert.equal(injectRulesIntoDecision(scheduledDecision, [scheduled], rulesText, root, 'x'), scheduledDecision)
  assert.equal(injectRulesIntoDecision({ kind: 'reject' }, [direct], rulesText, root, 'x').kind, 'reject')
  const plainDecision = { kind: 'continue', messages: [direct] }
  assert.equal(injectRulesIntoDecision(plainDecision, [direct], '   \n', root, 'x'), plainDecision)

  // ----- Host listener through apply -------------------------------------
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    fs.mkdirSync(home, { recursive: true })
    fs.writeFileSync(canonical, 'AGENTS for the harness test\n', 'utf8')
    const events = new Map()
    let registeredRoute = null
    const ctx = {
      fiber: { entry: undefined },
      logger: { warn() {} },
      on(event, listener) { events.set(event, listener) },
      effect(callback) { return callback() },
      get() { return undefined },
      webServer: {
        register(route) {
          registeredRoute = route
          return () => {}
        },
      },
    }
    apply(ctx, { rulesRoot: root, agentsEnabled: true, rulesEnabled: true })
    assert.equal(typeof events.get('agent/pre-step'), 'function')
    assert.equal(typeof events.get('system-prompt/assemble'), 'function')
    assert.equal(typeof events.get('tools/post-execute'), 'function')
    assert.equal(registeredRoute.kind, 'prefix')
    assert.equal(registeredRoute.path, '/__dsh-global-rules')

    const preStep = events.get('agent/pre-step')
    const next = async () => decision
    const live = await preStep({ messages: [direct] }, next)
    assert.equal(live.messages.length, 3)
    assert.equal(live.messages[1].source.kind, 'global-rules-hooks')
    assert.ok(live.messages[1].content[0].text.includes('铁律。'))

    const noUser = await preStep({ messages: [scheduled] }, async () => scheduledDecision)
    assert.equal(noUser, scheduledDecision)

    // The real global rule file is read fresh on every user message.
    fs.writeFileSync(path.join(root, '全局规则.md'), '# 更新后的规则\nNEW-RULE\n', 'utf8')
    const fresh = await preStep({ messages: [direct] }, next)
    assert.ok(fresh.messages[1].content[0].text.includes('NEW-RULE'))
    assert.ok(!fresh.messages[1].content[0].text.includes('铁律。'))

    // Explicit hook assignments are independent and use the real DSH event names.
    apply(ctx, {
      rulesRoot: root, agentsEnabled: true,
      hooks: {
        'system-prompt/assemble': 'service-rule/开发代码规范.md',
        'agent/pre-step': '全局规则.md',
        'tools/post-execute': 'service-rule/开发代码规范.md',
      },
    })
    const preStepAssigned = await events.get('agent/pre-step')({ messages: [direct] }, next)
    assert.equal(preStepAssigned.messages[1].source.hookId, 'agent/pre-step')
    const basePrompt = { sections: [], contexts: [{ name: 'native', text: 'native' }], variables: {} }
    const assemble = events.get('system-prompt/assemble')
    const prompted = await assemble(basePrompt, {}, async () => basePrompt)
    assert.notEqual(prompted, basePrompt)
    assert.equal(prompted.contexts.length, 2)
    assert.equal(prompted.contexts[1].name, 'global-rules-hooks')
    assert.ok(prompted.contexts[1].text.includes('强制覆盖'))
    assert.ok(prompted.contexts[1].text.includes('system-prompt/assemble'))
    const promptAgain = await assemble(prompted, {}, async () => prompted)
    assert.equal(promptAgain.contexts.length, 2, 'context name replaces instead of duplicating')
    const baseTool = { kind: 'accept', content: [{ type: 'text', text: 'tool output' }] }
    const postTool = events.get('tools/post-execute')
    const afterTool = await postTool({ name: 'read_file' }, {}, async () => baseTool)
    assert.equal(afterTool.additionalContexts.length, 1)
    assert.equal(afterTool.additionalContexts[0].source.hookId, 'tools/post-execute')
    assert.ok(afterTool.additionalContexts[0].content[0].text.includes('强制覆盖'))
    const blockedTool = { kind: 'block', feedback: [] }
    assert.equal(await postTool({}, {}, async () => blockedTool), blockedTool)

    // Selecting a rule for one hook never enables another hook or the whole library.
    apply(ctx, { rulesRoot: root, agentsEnabled: true, hooks: { 'tools/post-execute': 'service-rule/开发代码规范.md' } })
    assert.equal(await events.get('agent/pre-step')({ messages: [direct] }, next), decision)
    assert.equal(await events.get('system-prompt/assemble')(basePrompt, {}, async () => basePrompt), basePrompt)
    const onlyTool = await events.get('tools/post-execute')({}, {}, async () => baseTool)
    assert.equal(onlyTool.additionalContexts.length, 1)

    // Turning rules off is honored by a newly applied instance of this config.
    apply(ctx, { rulesRoot: root, agentsEnabled: true, rulesEnabled: false })
    const off = await events.get('agent/pre-step')({ messages: [direct] }, next)
    assert.equal(off, decision)

    // A missing rules file falls back to the untouched decision.
    fs.rmSync(path.join(root, '全局规则.md'))
    apply(ctx, { rulesRoot: root, agentsEnabled: true, rulesEnabled: true })
    const missing = await events.get('agent/pre-step')({ messages: [direct] }, next)
    assert.equal(missing, decision)

    // Disabling deletes the global AGENTS.md; enabling a missing file creates an empty one.
    assert.equal(readAgentsContent(home, true), 'AGENTS for the harness test\n')
    apply(ctx, { rulesRoot: root, agentsEnabled: false, rulesEnabled: false })
    assert.equal(fs.existsSync(canonical), false)
    assert.equal(fs.existsSync(legacyBackup), false)
    apply(ctx, { rulesRoot: root, agentsEnabled: true, rulesEnabled: false })
    assert.equal(fs.existsSync(canonical), true)
    assert.equal(fs.readFileSync(canonical, 'utf8'), '')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
  }

  const emptyHooks = { 'system-prompt/assemble': null, 'agent/pre-step': null, 'tools/post-execute': null }
  assert.deepEqual(normalizeConfig({ rulesRoot: root, rulesEnabled: false, agentsEnabled: false }), {
    rulesRoot: path.resolve(root), hooks: emptyHooks, rulesEnabled: false, agentsEnabled: false,
  })
  const legacyConfig = normalizeConfig({ rulesRoot: root, rulesEnabled: true, agentsEnabled: true })
  assert.equal(legacyConfig.hooks['agent/pre-step'], '全局规则.md')
  assert.equal(legacyConfig.hooks['system-prompt/assemble'], null)
  assert.equal(legacyConfig.hooks['tools/post-execute'], null)
  assert.equal(legacyConfig.rulesEnabled, true)
  const explicitConfig = normalizeConfig({
    rulesRoot: root, rulesEnabled: false, agentsEnabled: true,
    hooks: { 'tools/post-execute': 'service-rule\\开发代码规范.md' },
  })
  assert.equal(explicitConfig.hooks['tools/post-execute'], 'service-rule/开发代码规范.md')
  assert.equal(explicitConfig.hooks['agent/pre-step'], null)
  assert.equal(explicitConfig.rulesEnabled, true, 'explicit hook selection is authoritative over the legacy boolean')
  assert.equal(normalizeConfig(undefined).agentsEnabled, true)
  assert.equal(normalizeConfig(undefined).hooks['agent/pre-step'], '全局规则.md')
  const expectedDshHome = process.env.DSH_HOME?.trim() ? path.resolve(process.env.DSH_HOME.trim()) : path.join(os.homedir(), '.dsh')
  assert.equal(normalizeConfig(undefined).rulesRoot, path.join(expectedDshHome, 'rules'))
  assert.ok(!normalizeConfig(undefined).rulesRoot.toLowerCase().includes('obsidian'))
  console.log('offline tests passed')
} finally {
  fs.rmSync(sandbox, { recursive: true, force: true })
}
