#!/usr/bin/env node
/**
 * Apply queued workspace-tree session relocations with DSH fully closed.
 * Run: node offline-migrate.mjs --apply --home <DSH_HOME>
 * Backups and history stay under <DSH_HOME>/workspace-tree.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { applyPendingRelocations } from './session-migrate.js'

function arg(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

if (!process.argv.includes('--apply')) {
  console.error('只准备不执行：请完全退出 DSH，然后使用 --apply 运行。')
  process.exit(2)
}
const home = path.resolve(arg('--home') ?? process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh'))
if (!fs.existsSync(home)) {
  console.error('找不到 DSH 数据目录，请通过 --home 或 DSH_HOME 指定。')
  process.exit(2)
}
if (process.platform === 'win32') {
  let running = ''
  try { running = execFileSync('tasklist', ['/FI', 'IMAGENAME eq DeepSeek Harness.exe', '/NH'], { encoding: 'utf8', windowsHide: true }) } catch { /* treat unknown as not confirmed closed below */ }
  if (/DeepSeek Harness\.exe/i.test(running)) {
    console.error('检测到 DeepSeek Harness 正在运行。请完全退出 DSH 后再执行离线迁移。')
    process.exit(3)
  }
}
try {
  const result = applyPendingRelocations({ home })
  console.log(`离线迁移完成：${result.applied.length} 个任务。备份：${result.backupRoot ?? '无任务，无需备份'}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
