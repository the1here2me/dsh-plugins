/** Pure routing and message-format helpers shared by the Host routes and tests. */

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const MENTION_PREFIX = '@'

/** Longest names first so `@小测` cannot swallow the prefix of a longer `@小测试`. */
function byNameLength(left, right) {
  return right.length - left.length
}

function mentionPattern(members) {
  const names = [...new Set([...members].sort((left, right) => byNameLength(left.name, right.name)).map(member => member.name))]
  if (names.length === 0) return null
  return new RegExp(`${escapeRegExp(MENTION_PREFIX)}(?:${names.map(escapeRegExp).join('|')})(?![A-Za-z0-9_-])`, 'gi')
}

/**
 * Find every @name in the text. The longest member name wins at each position,
 * so mentioning `@小测试` never also mentions `@小测`.
 */
export function parseMentions(text, members) {
  const value = typeof text === 'string' ? text : ''
  const found = []
  const seen = new Set()
  const memberStarts = new Set()
  const pattern = mentionPattern(members)
  if (pattern !== null) {
    for (const match of value.matchAll(pattern)) {
      memberStarts.add(match.index)
      const name = match[0].slice(MENTION_PREFIX.length).toLowerCase()
      const member = members.find(item => item.name.toLowerCase() === name)
      if (member && !seen.has(member.id)) {
        seen.add(member.id)
        found.push(member)
      }
    }
  }
  // A member named e.g. 用户代表 wins over the user mention at the same position.
  let mentionsUser = false
  for (const match of value.matchAll(/@(?:用户|user|群主)(?![A-Za-z0-9_-])/gi)) {
    if (!memberStarts.has(match.index)) { mentionsUser = true; break }
  }
  return { members: found, mentionsUser }
}

/** Decide who receives a user message: explicit @ wins, otherwise the coordinator takes it. */
export function routeUserMessage(text, members) {
  const { members: mentioned } = parseMentions(text, members)
  if (mentioned.length > 0) return { targets: mentioned.map(member => member.id), via: 'mention' }
  const coordinator = members.find(member => member.isCoordinator === true)
  if (coordinator) return { targets: [coordinator.id], via: 'coordinator' }
  return { targets: [], via: 'none' }
}

/** Remove @name tokens of the given members, leaving the task text readable. */
export function stripMentions(text, members) {
  let value = typeof text === 'string' ? text : ''
  const pattern = mentionPattern(members)
  if (pattern !== null) value = value.replace(pattern, '')
  return value.replace(/[ \t]{2,}/g, ' ').trim()
}

export const STATE_LABELS = {
  awaiting_confirm: '待确认',
  open: '待接取',
  in_progress: '执行中',
  submitted: '待发布方确认',
  returned: '已退回待处理',
  done: '已完成',
  cancelled: '已取消',
}

export const KIND_LABELS = {
  claim: '接取',
  progress: '进展',
  question: '问题反馈',
  reply: '回复',
  delivery: '交付',
  accepted: '验收通过',
  rejected: '退回',
  comment: '说明',
}

export function senderLabel(senderType, senderName) {
  if (senderType === 'user') return '用户'
  if (senderType === 'system') return '系统'
  return senderName
}

/** The one-line entry written into the group timeline for a task change. */
export function timelineText(actor, kind, task) {
  const verb = KIND_LABELS[kind] ?? kind
  return `${actor} ${verb}任务 #${task.id}「${task.title}」 · ${STATE_LABELS[task.state] ?? task.state}`
}

export const TASK_END_STATES = new Set(['done', 'cancelled'])
