/**
 * dsh-group-chat — Client half.
 *
 * Adds an "Agent groups" main panel: group list, members, chat timeline,
 * pending task confirmations and a paged task board with detail entries.
 * Host state is read through this bundle's authenticated same-origin route.
 * Only React from the browser module table is imported.
 */
window.__ModuleLoader__.load({
  id: 'dsh-group-chat',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React
    const NS = 'groupChat'
    const PANEL_ID = 'agent-groups'
    const API = '/__dsh-group-chat'

    const zh = {
      panel: 'Agent 群聊', title: 'Agent 群聊', groups: '群聊', newGroup: '新建群聊', newGroupTitle: '新建群聊', groupName: '群名称', groupNamePlaceholder: '例如：A 项目修复群',
      renameGroup: '重命名群聊', renameGroupTitle: '重命名群聊', confirm: '确定', cancel: '取消', back: '返回群列表', delete: '删除',
      emptyTitle: '还没有群聊', emptyHint: '新建一个群，把工作区里的会话拉进来当成员。', noGroupSelected: '选择左侧的群聊开始。',
      members: '成员', addMember: '拉取已有会话', addMemberTitle: '拉取工作区会话', newMember: '新建成员', newMemberTitle: '新建成员',
      pulledHint: '拉取已有会话不会写入定位或方向，只把它原有的对话接到群聊。', createdHint: '新建成员会创建独立会话，并把这里的定位与方向作为第一条说明放进它的收件箱。',
      memberName: '群内称呼', memberNamePlaceholder: '例如：开发A', role: '角色定位', rolePlaceholder: '例如：后端工程师、只读审查员（可留空）', roleUnset: '未设角色', isCoordinator: '设为管家（协调员）', coordinatorTag: '管家', coordinatorHint: '每群只能有一位管家：接住用户需求、提交待确认任务、跟踪验收。', transferCoordinator: '转交管家身份',
      kindPulled: '已有会话', kindCreated: '内新建', sessionId: '会话 ID', copyId: '复制会话 ID', copied: '已复制', cwd: '工作区目录', chooseSession: '选择会话',
      noAvailableSessions: '没有可拉取的会话', direction: '定位与方向', directionPlaceholder: '说明这个成员是谁、负责什么、边界与输出物。', cwdPlaceholder: '工作区目录（绝对路径，留空则使用插件目录）',
      createMemberSubmit: '创建成员', addMemberSubmit: '加入群聊', editMember: '编辑称呼 / 定位', editMemberTitle: '编辑成员', removeMember: '移出群聊',
      confirmRemoveMember: '确定把这个成员移出群聊吗？会话和它的历史都会保留。', groupNameRequired: '请填写群名称', memberNameRequired: '请填写群内称呼', directionRequired: '新成员需要填写定位与方向', sessionRequired: '请选择一个会话',
      saved: '已保存', loading: '正在读取…', connecting: '正在连接…', errorLoad: '读取失败', retry: '重试', close: '关闭', refresh: '刷新',
      coordinatorOnly: '这个群还没有管家。把某个成员设为管家后，不 @ 任何人的消息才会有人接。', noMembers: '还没有成员',
      messages: '群聊消息', composerPlaceholder: '发消息给群… 输入 @ 选择成员；不 @ 任何人由管家接手，也可右键右侧成员提及。', send: '发送', sending: '发送中…',
      mentionHint: '输入 @ 提及成员，或右键右侧成员提及', noMessages: '还没有消息。', userLabel: '用户', systemLabel: '系统', you: '你',
      routedTo: '已送达', routeFailed: '未送达', noCoordinatorNotice: '这个群还没有管家，也没有 @ 到任何成员，消息没有送达。', messageEmpty: '消息不能为空。',
      pendingConfirm: '待你确认的任务', confirmPublish: '确认并派发', cancelDraft: '取消任务', confirmHint: '确认后才会把任务正式发给接收方并唤醒它。', brief: '任务说明', briefMore: '展开全部', briefLess: '收起',
      tasks: '任务', tasksCount: '共 {n} 条', pagePrev: '上一页', pageNext: '下一页', pageInfo: '第 {page} / {pages} 页', stateFilterAll: '全部状态', stateFilterMine: '只看我的',
      noTasks: '还没有任务。在群里向管家提需求，确认后会出现在这里。', titleCol: '任务', stateCol: '状态', ownerCol: '发布方 → 接收方', timeCol: '更新', entriesCount: '明细',
      taskDetail: '任务详情', taskClose: '关闭详情', entries: '明细记录', noEntries: '还没有记录。', loadMoreEntries: '加载更早记录', commentPlaceholder: '作为用户补充评论…', addComment: '添加评论',
      reviewAccept: '验收通过', reviewReject: '退回修复', reviewNote: '验收意见（退回必填）', reviewNotePlaceholder: '写明需要修复的问题…', reviewAccepted: '已验收通过', reviewRejected: '已退回',
      cancelActiveTask: '取消任务', confirmCancelTask: '确定取消这个任务吗？接收方会收到通知。', actionBusy: '正在处理…', entryAuthor: '作者',
      detailMissing: '任务详情不存在', backToList: '返回任务列表', publish: '发布', publishedTo: '已发布并唤醒', notWoken: '未能唤醒目标会话',
      save: '保存', running: '运行中', reviewNoteRequired: '退回修复时必须填写验收意见。', readOnlyReview: '交付验收由任务发布方确认；当前仅可查看。',
      notifications: '通知', notificationTitle: '群聊通知', notificationHint: '管家或成员在群里提到了你，或任务有了新进展。', dismiss: '知道了',
      pickDirectory: '选择目录…', directoryCanceled: '未选择目录，已取消。', directoryFailed: '无法打开目录选择器。', confirmRemoveTitle: '移出成员', confirmCancelTitle: '取消任务',
      stateAll: '全部状态', stateAwaiting: '待确认', stateOpen: '待接取', stateInProgress: '执行中', stateSubmitted: '待发布方确认', stateReturned: '已退回待处理', stateDone: '已完成', stateCancelled: '已取消',
      kindClaim: '接取', kindProgress: '进展', kindQuestion: '问题反馈', kindReply: '回复', kindDelivery: '交付', kindAccepted: '验收通过', kindRejected: '退回', kindComment: '说明',
      titlePlaceholder: '任务标题', briefPlaceholder: '任务说明与验收标准', publishNote: '确认前不会通知接收方。', copyFailed: '复制失败', userMention: '用户',
    }
    const en = {
      panel: 'Agent groups', title: 'Agent groups', groups: 'Groups', newGroup: 'New group', newGroupTitle: 'New group', groupName: 'Group name', groupNamePlaceholder: 'For example: Project A fixes',
      renameGroup: 'Rename group', renameGroupTitle: 'Rename group', confirm: 'OK', cancel: 'Cancel', back: 'Back to groups', delete: 'Delete',
      emptyTitle: 'No groups yet', emptyHint: 'Create a group, then pull sessions from your workspaces in as members.', noGroupSelected: 'Pick a group on the left to begin.',
      members: 'Members', addMember: 'Pull session', addMemberTitle: 'Pull a workspace session', newMember: 'New member', newMemberTitle: 'New member',
      pulledHint: 'A pulled session keeps its existing context; no positioning or direction is written to it.', createdHint: 'A new member gets its own session, and the positioning here is queued in its inbox.',
      memberName: 'Group name', memberNamePlaceholder: 'For example: Dev A', role: 'Role', rolePlaceholder: 'For example: backend engineer, reviewer', roleUnset: 'No role set', isCoordinator: 'Make coordinator', coordinatorTag: 'Coordinator', coordinatorHint: 'One coordinator per group: takes user requests, drafts tasks for confirmation, tracks reviews.',
      kindPulled: 'Existing session', kindCreated: 'New in group', sessionId: 'Session ID', copyId: 'Copy session ID', copied: 'Copied', cwd: 'Working directory', chooseSession: 'Choose session',
      noAvailableSessions: 'No session available to pull', direction: 'Positioning and direction', directionPlaceholder: 'Who this member is, what it owns, its boundaries and outputs.', cwdPlaceholder: 'Working directory (absolute path; leave empty for the plugin folder)',
      createMemberSubmit: 'Create member', addMemberSubmit: 'Add to group', editMember: 'Edit name / positioning', editMemberTitle: 'Edit member', removeMember: 'Remove from group',
      confirmRemoveMember: 'Remove this member from the group? Its session and history are kept.', groupNameRequired: 'Enter a group name', memberNameRequired: 'Enter a group name for the member', directionRequired: 'A new member needs positioning and direction', sessionRequired: 'Choose a session',
      saved: 'Saved', loading: 'Loading…', connecting: 'Connecting…', errorLoad: 'Failed to load', retry: 'Retry', close: 'Close', refresh: 'Refresh',
      coordinatorOnly: 'This group has no coordinator. Make a member the coordinator so messages without @ reach someone.', noMembers: 'No members yet',
      messages: 'Messages', composerPlaceholder: 'Message the group… Type @ to mention a member; without @ the coordinator takes it. You can also right-click a member on the right.', send: 'Send', sending: 'Sending…',
      mentionHint: 'Type @ to mention a member, or right-click a member on the right', noMessages: 'No messages yet.', userLabel: 'User', systemLabel: 'System', you: 'You',
      routedTo: 'delivered', routeFailed: 'not delivered', noCoordinatorNotice: 'This group has no coordinator and nobody was mentioned; the message was not delivered.', messageEmpty: 'Message cannot be empty.',
      pendingConfirm: 'Tasks waiting for your confirmation', confirmPublish: 'Confirm and dispatch', cancelDraft: 'Cancel task', confirmHint: 'Only after confirmation is the task sent to and woken for its assignee.', brief: 'Task brief', briefMore: 'Show all', briefLess: 'Collapse',
      tasks: 'Tasks', tasksCount: '{n} total', pagePrev: 'Prev', pageNext: 'Next', pageInfo: 'Page {page} / {pages}', stateFilterAll: 'All states', stateFilterMine: 'Mine only',
      noTasks: 'No tasks yet. Tell the coordinator what you need; confirmed tasks will show up here.', titleCol: 'Task', stateCol: 'State', ownerCol: 'Publisher → assignee', timeCol: 'Updated', entriesCount: 'Entries',
      taskDetail: 'Task detail', taskClose: 'Close detail', entries: 'Entries', noEntries: 'No entries yet.', loadMoreEntries: 'Load earlier entries', commentPlaceholder: 'Add a comment as the user…', addComment: 'Add comment',
      reviewAccept: 'Accept delivery', reviewReject: 'Return to fix', reviewNote: 'Review note (required when returning)', reviewNotePlaceholder: 'Describe what has to be fixed…', reviewAccepted: 'Accepted', reviewRejected: 'Returned',
      cancelActiveTask: 'Cancel task', confirmCancelTask: 'Cancel this task? The assignee will be notified.', actionBusy: 'Working…', entryAuthor: 'Author',
      detailMissing: 'Task detail not found', backToList: 'Back to tasks', publish: 'Publish', publishedTo: 'Published and woke', notWoken: 'Could not wake the target session',
      save: 'Save', running: 'Running', reviewNoteRequired: 'A review note is required when returning a delivery.', readOnlyReview: 'Only the task publisher can accept or return a delivery; this view is read-only.',
      notifications: 'Notifications', notificationTitle: 'Group notifications', notificationHint: 'Someone mentioned you in a group, or a task has a new update.', dismiss: 'Dismiss',
      pickDirectory: 'Choose folder…', directoryCanceled: 'No folder chosen.', directoryFailed: 'Could not open the folder picker.', confirmRemoveTitle: 'Remove member', confirmCancelTitle: 'Cancel task',
      stateAll: 'All states', stateAwaiting: 'Awaiting confirmation', stateOpen: 'Open', stateInProgress: 'In progress', stateSubmitted: 'Awaiting publisher', stateReturned: 'Returned to fix', stateDone: 'Done', stateCancelled: 'Cancelled',
      kindClaim: 'Claim', kindProgress: 'Progress', kindQuestion: 'Question', kindReply: 'Reply', kindDelivery: 'Delivery', kindAccepted: 'Accepted', kindRejected: 'Returned', kindComment: 'Note',
      titlePlaceholder: 'Task title', briefPlaceholder: 'Instructions and acceptance criteria', publishNote: 'The assignee is not notified before confirmation.', copyFailed: 'Copy failed', userMention: 'user',
    }
    const dictionaries = { zh, en }

    const CSS = `
.gc-root{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}
.gc-root *{box-sizing:border-box}
.gc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;padding:0 20px;border-bottom:0.5px solid var(--dsw-alias-border-l1);flex:none}
.gc-head-title{font-size:16px;font-weight:600;line-height:24px;display:flex;align-items:center;gap:8px;min-width:0}
.gc-head-title span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-head-actions{display:flex;align-items:center;gap:8px;flex:none}
.gc-body{display:flex;flex:1 1 auto;min-height:0;min-width:0}
.gc-stage{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column}
.gc-side{width:232px;flex:none;display:flex;flex-direction:column;min-height:0;border-right:0.5px solid var(--dsw-alias-border-l1)}
.gc-side-head{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 6px 14px;color:var(--dsw-alias-label-tertiary);font-size:12px;font-weight:600;flex:none}
.gc-side-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:0 8px 10px}
.gc-group-row{display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:34px;padding:5px 8px;margin:0;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
.gc-group-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-group-row[aria-current="true"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));font-weight:600}
.gc-group-row .gc-ico{color:var(--dsw-alias-label-tertiary);flex:none}
.gc-group-row[aria-current="true"] .gc-ico{color:var(--dsw-alias-brand-primary)}
.gc-group-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-main{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column}
.gc-columns{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);flex:1 1 auto;min-height:0;min-width:0}
.gc-col{display:flex;flex-direction:column;min-height:0;min-width:0}
.gc-col+.gc-col{border-left:0.5px solid var(--dsw-alias-border-l1)}
.gc-col-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:40px;padding:6px 14px;flex:none;color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}
.gc-col-head-title{display:inline-flex;align-items:center;gap:6px}
.gc-count{color:var(--dsw-alias-label-tertiary);font-weight:400;font-variant-numeric:tabular-nums}
.gc-col-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 14px 10px}
.gc-msg{display:flex;flex-direction:column;gap:2px;padding:7px 0;min-width:0}
.gc-msg-head{display:flex;align-items:baseline;gap:6px;min-width:0}
.gc-msg-name{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-msg-role{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none}
.gc-msg-time{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none;margin-left:auto}
.gc-msg-text{font-size:13px;line-height:21px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary)}
.gc-msg-user .gc-msg-name{color:var(--dsw-alias-brand-primary)}
.gc-msg-system .gc-msg-text{color:var(--dsw-alias-label-tertiary);font-size:12px}
.gc-msg-task .gc-msg-text{color:var(--dsw-alias-label-secondary);font-size:12px}
.gc-routes{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
.gc-route{display:inline-flex;align-items:center;gap:4px;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary)}
.gc-route-ok{color:var(--dsw-alias-state-success-primary)}
.gc-route-fail{color:var(--dsw-alias-state-error-primary)}
.gc-composer{flex:none;padding:8px 14px 12px;border-top:0.5px solid var(--dsw-alias-border-l1)}
.gc-mention-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding-bottom:6px}
.gc-mention-label{font-size:11px;color:var(--dsw-alias-label-tertiary);margin-right:2px}
.gc-mention-chip{display:inline-flex;align-items:center;height:22px;padding:0 7px;border:0;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;line-height:16px;cursor:pointer}
.gc-mention-chip:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-composer-row{display:flex;align-items:flex-end;gap:8px}
.gc-textarea{flex:1 1 auto;min-width:0;min-height:38px;max-height:132px;resize:none;padding:7px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:21px}
.gc-textarea::placeholder,.gc-input::placeholder{color:var(--dsw-alias-label-tertiary)}
.gc-textarea:focus,.gc-textarea:focus-visible,.gc-input:focus,.gc-input:focus-visible{outline:none;border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.gc-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:30px;padding:4px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:19px;white-space:nowrap;cursor:pointer}
.gc-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-btn:focus-visible,.gc-icon-btn:focus-visible,.gc-group-row:focus-visible,.gc-row-button:focus-visible,.gc-link:focus-visible,.gc-mention-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.gc-btn:disabled{opacity:.5;cursor:default}
.gc-btn-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-on-brand,var(--dsw-alias-bg-base))}
.gc-btn-primary:hover:not(:disabled){background:var(--dsw-alias-brand-primary);opacity:.88}
.gc-btn-danger{color:var(--dsw-alias-state-error-primary)}
.gc-btn-sm{min-height:24px;padding:2px 8px;font-size:11px;line-height:17px}
.gc-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;flex:none}
.gc-icon-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary)}
.gc-ico{display:inline-block;flex:none;vertical-align:middle}
.gc-empty{padding:18px 14px;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:21px}
.gc-notice{display:flex;align-items:flex-start;gap:6px;margin:8px 14px 0;padding:7px 10px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px;flex:none;overflow-wrap:anywhere}
.gc-error{color:var(--dsw-alias-state-error-primary)}
.gc-warn{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:19px;margin-top:6px;overflow-wrap:anywhere}
.gc-member{display:flex;gap:8px;align-items:flex-start;padding:8px 0;min-width:0}
.gc-member+.gc-member{border-top:0.5px solid var(--dsw-alias-border-l1)}
.gc-avatar{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600;flex:none;overflow:hidden}
.gc-avatar-coordinator{color:var(--dsw-alias-brand-primary)}
.gc-member-body{flex:1 1 auto;min-width:0}
.gc-member-line{display:flex;flex-wrap:wrap;align-items:center;gap:5px;min-width:0}
.gc-member-name{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.gc-tag{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:4px;font-size:11px;line-height:17px;font-weight:400;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);white-space:nowrap}
.gc-tag-brand{color:var(--dsw-alias-brand-primary)}
.gc-tag-warn{color:var(--dsw-alias-state-business-primary,var(--dsw-alias-label-secondary))}
.gc-tag-ok{color:var(--dsw-alias-state-success-primary)}
.gc-tag-err{color:var(--dsw-alias-state-error-primary)}
.gc-tag-running{color:var(--dsw-alias-state-success-primary)}
.gc-member-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:3px;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);min-width:0}
.gc-meta-item{display:inline-flex;align-items:center;gap:3px;min-width:0;max-width:100%}
.gc-meta-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-member-direction{margin-top:4px;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere}
.gc-member-actions{display:flex;align-items:center;gap:2px;flex:none}
.gc-link{border:0;padding:0;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;line-height:17px;cursor:pointer}
.gc-link:hover{text-decoration:underline}
.gc-card{margin:2px 0 10px;padding:9px 11px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-2);min-width:0}
.gc-card-title{font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.gc-card-meta{display:flex;flex-wrap:wrap;gap:3px 8px;margin-top:2px;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary)}
.gc-card-brief{margin-top:5px;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere}
.gc-card-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.gc-card-hint{margin-top:6px;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary)}
.gc-task-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 0 6px;flex:none}
.gc-task-tools{display:flex;align-items:center;gap:6px;padding:0 0 8px;flex:none;flex-wrap:wrap}
.gc-select{height:28px;padding:3px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:19px}
.gc-select:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}
.gc-task-list{display:flex;flex-direction:column;min-height:0;overflow-y:auto;flex:1 1 auto}
.gc-task-row{display:grid;grid-template-columns:38px minmax(0,1fr) auto;align-items:center;gap:8px;width:100%;min-width:0;min-height:36px;padding:6px 4px;margin:0;border:0;border-bottom:0.5px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
.gc-task-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-task-row[aria-current="true"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-task-id{font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.gc-task-main{min-width:0;display:flex;flex-direction:column;gap:1px}
.gc-task-title{font-size:13px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}
.gc-task-owner{font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-task-right{display:flex;align-items:center;gap:6px;flex:none}
.gc-pager{display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 0 0;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);flex:none;flex-wrap:wrap}
.gc-detail{display:flex;flex-direction:column;min-height:0;flex:1 1 auto}
.gc-detail-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:0 14px 8px}
.gc-detail-title{font-size:14px;font-weight:600;line-height:22px;overflow-wrap:anywhere}
.gc-detail-brief{padding:8px 10px;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary);margin:6px 0 3px}
.gc-entry{padding:8px 0;min-width:0}
.gc-entry+.gc-entry{border-top:0.5px solid var(--dsw-alias-border-l1)}
.gc-entry-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.gc-entry-id{color:var(--dsw-alias-label-tertiary);font-size:11px;font-variant-numeric:tabular-nums}
.gc-entry-author{color:var(--dsw-alias-label-primary);font-weight:600}
.gc-entry-body{margin-top:3px;font-size:12px;line-height:20px;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere}
.gc-load-more{display:flex;justify-content:center;padding:4px 0}
.gc-detail-foot{flex:none;padding:8px 14px 12px;border-top:0.5px solid var(--dsw-alias-border-l1);display:flex;flex-direction:column;gap:6px}
.gc-overlay{position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;padding:20px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.gc-dialog{width:min(460px,94vw);max-height:86vh;overflow-y:auto;padding:16px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);box-shadow:0 8px 30px color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.gc-dialog-wide{width:min(540px,94vw)}
.gc-dialog-title{margin:0 0 4px;font-size:15px;font-weight:600;line-height:22px}
.gc-dialog-hint{margin:0 0 10px;font-size:12px;line-height:19px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.gc-field{display:flex;flex-direction:column;gap:4px;margin-bottom:10px;min-width:0}
.gc-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.gc-input,.gc-textarea-input{display:block;width:100%;min-height:32px;padding:5px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
.gc-textarea-input{min-height:76px;resize:vertical}
.gc-input:focus,.gc-input:focus-visible,.gc-textarea-input:focus,.gc-textarea-input:focus-visible{outline:none;border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.gc-hint{font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary)}
.gc-check{display:inline-flex;align-items:center;gap:6px;margin:10px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.gc-check input{width:14px;height:14px;margin:0;accent-color:var(--dsw-alias-brand-primary)}
.gc-notification{padding:10px 12px;border:1px solid var(--dsw-alias-brand-primary);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;overflow-wrap:anywhere}
.gc-row{display:flex;align-items:flex-end;gap:6px;min-width:0}
.gc-dialog-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:12px}
.gc-session-option{display:flex;flex-direction:column;gap:1px;padding:7px 9px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;width:100%;min-height:46px}
.gc-session-option:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-session-option[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-selected,var(--dsw-alias-bg-layer-2))}
.gc-session-option:disabled{opacity:.5;cursor:default}
.gc-session-option-title{font-size:13px;line-height:19px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-session-option-sub{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.gc-session-list{display:flex;flex-direction:column;gap:5px;max-height:250px;overflow-y:auto;padding:1px}
.gc-tabs{display:flex;align-items:center;gap:4px}
.gc-tab{height:28px;padding:3px 10px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:19px;cursor:pointer}
.gc-tab:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gc-tab[aria-selected="true"]{background:var(--dsw-alias-interactive-bg-selected,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-weight:600}
.gc-center{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:28px 22px;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:21px}
.gc-center-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}
.gc-toasts{position:absolute;right:16px;bottom:16px;z-index:10002;display:flex;flex-direction:column;gap:6px;max-width:min(380px,80vw);pointer-events:none}
.gc-toast{padding:8px 11px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:12px;line-height:19px;box-shadow:0 6px 20px color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);overflow-wrap:anywhere}
.gc-toast-ok{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,var(--dsw-alias-border-l2))}
.gc-toast-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l2));color:var(--dsw-alias-state-error-primary)}
@media (max-width:900px){.gc-columns{grid-template-columns:minmax(0,1fr);overflow-y:auto}.gc-col{min-height:320px}.gc-col+.gc-col{border-left:0;border-top:0.5px solid var(--dsw-alias-border-l1)}.gc-root{overflow-y:auto}.gc-side{width:180px}.gc-member-actions{flex-wrap:wrap}}
/* ---------- QQ-style group workspace (new shell) ---------- */
.gcq-root{display:flex;width:100%;height:100%;min-height:0;min-width:0;position:relative;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}
.gcq-root *{box-sizing:border-box}
.gcq-rail{width:268px;flex:none;display:flex;flex-direction:column;min-height:0;border-right:0.5px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base)) 55%,var(--dsw-alias-bg-base))}
.gcq-rail-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 12px 10px 18px;flex:none}
.gcq-rail-title{display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:650;line-height:22px;letter-spacing:.1px;min-width:0}
.gcq-rail-title .gc-ico{color:var(--dsw-alias-brand-primary)}
.gcq-rail-actions{display:flex;align-items:center;gap:2px;flex:none}
.gcq-bell{position:relative}
.gcq-bell-count{position:absolute;top:-3px;right:-4px;min-width:15px;height:15px;padding:0 4px;border-radius:999px;background:var(--dsw-alias-state-error-primary);color:#fff;font-size:10px;line-height:15px;font-weight:600;text-align:center;font-variant-numeric:tabular-nums;box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base)}
.gcq-conv-list{flex:1 1 auto;min-height:0;overflow-y:auto;padding:2px 8px 12px;display:flex;flex-direction:column;gap:2px}
.gcq-conv{display:flex;align-items:center;gap:10px;width:100%;min-width:0;padding:9px 10px;margin:0;border:0;border-radius:11px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;flex:none}
.gcq-conv:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gcq-conv[aria-current="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
.gcq-conv:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.gcq-gavatar{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:14px;flex:none;font-size:16px;font-weight:650;line-height:1;background:color-mix(in srgb,var(--gcq-tone,var(--dsw-alias-brand-primary)) 18%,var(--dsw-alias-bg-layer-2));color:color-mix(in srgb,var(--gcq-tone,var(--dsw-alias-brand-primary)) 76%,var(--dsw-alias-label-primary));user-select:none}
.gcq-gavatar-sm{width:38px;height:38px;border-radius:13px;font-size:15px}
.gcq-conv-body{flex:1 1 auto;min-width:0}
.gcq-conv-top{display:flex;align-items:baseline;gap:8px;min-width:0}
.gcq-conv-name{flex:1 1 auto;min-width:0;font-size:13.5px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gcq-conv-time{flex:none;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.gcq-conv-preview{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.gcq-rail-empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px;padding:34px 18px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:19px}
.gcq-rail-empty-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.gcq-rail-empty-ico{display:flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary)}
.gcq-stage{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative;background:var(--dsw-alias-bg-base)}
.gcq-chat-header{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:68px;padding:11px 20px;border-bottom:0.5px solid var(--dsw-alias-border-l1);flex:none;background:var(--dsw-alias-bg-base)}
.gcq-chat-title{display:flex;align-items:center;gap:10px;min-width:0}
.gcq-chat-heading-wrap{min-width:0}
.gcq-chat-heading-line{display:flex;align-items:center;gap:3px;min-width:0}
.gcq-chat-heading{font-size:16px;font-weight:650;line-height:23px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}
.gcq-rename-btn{width:22px;height:22px}
.gcq-chat-sub{font-size:11.5px;line-height:17px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.gcq-chat-actions{display:flex;align-items:center;gap:6px;flex:none}
.gcq-task-toggle{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px 0 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:500;line-height:18px;white-space:nowrap;cursor:pointer}
.gcq-task-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gcq-task-toggle[aria-expanded="true"]{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,var(--dsw-alias-bg-base));color:var(--dsw-alias-brand-primary)}
.gcq-task-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.gcq-task-count{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:18px;font-weight:600;font-variant-numeric:tabular-nums}
.gcq-task-toggle[aria-expanded="true"] .gcq-task-count{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-brand-primary)}
.gcq-task-count-hot{background:var(--dsw-alias-state-error-primary);color:#fff}
.gcq-stage-body{position:relative;flex:1 1 auto;min-height:0;min-width:0;display:flex;overflow:hidden}
.gcq-chat-layout{display:flex;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}
.gcq-chat-pane{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.gcq-chat-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:18px 22px 8px;scroll-behavior:smooth;display:flex;flex-direction:column}
.gcq-mrow{display:flex;flex:none;align-items:flex-start;gap:9px;margin:0 0 14px;min-width:0;max-width:100%}
.gcq-mrow-own{flex-direction:row-reverse}
.gcq-mrow-system{justify-content:center;margin:6px 0 12px}
.gcq-sys{display:inline-block;max-width:82%;padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:17px;text-align:center;overflow-wrap:anywhere}
.gcq-mrow-avatar{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;flex:none;margin-top:1px;font-size:13px;font-weight:650;line-height:1;background:color-mix(in srgb,var(--gcq-tone,var(--dsw-alias-brand-primary)) 18%,var(--dsw-alias-bg-layer-2));color:color-mix(in srgb,var(--gcq-tone,var(--dsw-alias-brand-primary)) 76%,var(--dsw-alias-label-primary));user-select:none}
.gcq-mrow-avatar-own{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 88%,var(--dsw-alias-bg-base));color:var(--dsw-alias-on-brand,var(--dsw-alias-bg-base))}
.gcq-mrow-body{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:min(76%,700px)}
.gcq-mrow-own .gcq-mrow-body{align-items:flex-end}
.gcq-mrow-meta{display:flex;align-items:center;gap:6px;max-width:100%;min-width:0;margin:0 3px 3px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}
.gcq-mrow-own .gcq-mrow-meta{flex-direction:row-reverse}
.gcq-mrow-name{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px}
.gcq-mrow-time{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.gcq-chip{display:inline-flex;align-items:center;height:17px;padding:0 5px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);font-size:10.5px;line-height:17px;font-weight:500;white-space:nowrap;max-width:130px;overflow:hidden;text-overflow:ellipsis}
.gcq-chip-brand{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary)}
.gcq-chip-ok{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-success-primary)}
.gcq-chip-warn{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)) 12%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary))}
.gcq-bubble{min-width:0;max-width:100%;padding:8px 12px;border:0.5px solid color-mix(in srgb,var(--dsw-alias-border-l1) 72%,transparent);border-radius:4px 14px 14px 14px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13.5px;line-height:21px;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 1px 1px color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent)}
.gcq-mrow-own .gcq-bubble{border-color:transparent;border-radius:14px 4px 14px 14px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-on-brand,var(--dsw-alias-bg-base));box-shadow:none}
.gcq-mrow .gc-routes{margin-top:3px}
.gcq-chat-empty{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:28px 20px;text-align:center;color:var(--dsw-alias-label-tertiary)}
.gcq-chat-empty-ico{display:flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:22px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);margin-bottom:4px}
.gcq-chat-empty-title{font-size:14px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-secondary)}
.gcq-chat-empty-hint{font-size:12px;line-height:19px;max-width:330px;color:var(--dsw-alias-label-tertiary)}
.gcq-composer{flex:none;padding:6px 20px 16px;background:var(--dsw-alias-bg-base)}
.gcq-composer-box{position:relative;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-base);padding:7px 10px 8px 11px;transition:border-color .12s,box-shadow .12s}
.gcq-composer-box:focus-within{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l1));box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.gcq-composer-tools{display:flex;align-items:center;gap:6px;min-height:26px}
.gcq-tool-btn{display:inline-flex;align-items:center;gap:4px;height:25px;padding:0 7px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.gcq-tool-btn:hover,.gcq-tool-btn[aria-expanded="true"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.gcq-tool-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.gcq-composer-tip{margin-left:auto;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gcq-mention-suggest{position:absolute;left:10px;bottom:calc(100% + 6px);z-index:60;display:flex;flex-direction:column;gap:2px;min-width:220px;max-width:min(360px,calc(100vw - 48px));max-height:190px;overflow-y:auto;padding:5px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-2));box-shadow:0 8px 24px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.gcq-mention-option{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:30px;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:18px;text-align:left;cursor:pointer}
.gcq-mention-option:hover,.gcq-mention-option-active,.gcq-mention-option[aria-selected="true"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gcq-mention-option-name{font-weight:550;color:var(--dsw-alias-label-primary);white-space:nowrap}
.gcq-mention-option-detail{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gcq-mention-pop{display:flex;flex-wrap:wrap;gap:5px;padding:5px 1px 8px;margin-bottom:5px;border-bottom:0.5px dashed var(--dsw-alias-border-l1);max-height:118px;overflow-y:auto}
.gcq-input-row{display:flex;align-items:flex-end;gap:8px;margin-top:1px}
.gcq-textarea{flex:1 1 auto;min-width:0;min-height:27px;max-height:132px;resize:none;border:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13.5px;line-height:21px;padding:3px 2px;outline:none}
.gcq-textarea::placeholder{color:var(--dsw-alias-label-tertiary)}
.gcq-send{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:32px;padding:0 14px;border:0;border-radius:9px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-on-brand,var(--dsw-alias-bg-base));font:inherit;font-size:12.5px;font-weight:500;line-height:18px;white-space:nowrap;cursor:pointer}
.gcq-send:hover:not(:disabled){opacity:.9}
.gcq-send:disabled{opacity:.42;cursor:default}
.gcq-send:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.gcq-route-status{padding:6px 2px 0}
.gcq-member-rail{width:276px;flex:none;display:flex;flex-direction:column;min-height:0;border-left:0.5px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base)) 40%,var(--dsw-alias-bg-base))}
.gcq-member-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:15px 14px 8px 16px;flex:none}
.gcq-member-title{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;line-height:18px;font-weight:650;color:var(--dsw-alias-label-secondary)}
.gcq-member-title .gc-ico{color:var(--dsw-alias-label-tertiary)}
.gcq-member-count{font-size:11px;line-height:17px;font-weight:500;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);padding:0 6px;border-radius:8px;font-variant-numeric:tabular-nums}
.gcq-member-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:2px 8px 10px}
.gcq-member-empty{margin:8px 8px 4px;padding:11px 12px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:19px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.gcq-member-warn{color:var(--dsw-alias-state-business-primary,var(--dsw-alias-label-secondary))}
.gcq-mem{display:flex;align-items:flex-start;gap:9px;padding:8px 8px;border-radius:10px;min-width:0}
.gcq-mem:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gcq-mem-avatar{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;flex:none;margin-top:1px;font-size:12px;font-weight:650;line-height:1;background:color-mix(in srgb,var(--gcq-tone,var(--dsw-alias-brand-primary)) 18%,var(--dsw-alias-bg-layer-2));color:color-mix(in srgb,var(--gcq-tone,var(--dsw-alias-brand-primary)) 76%,var(--dsw-alias-label-primary));user-select:none}
.gcq-mem-body{flex:1 1 auto;min-width:0}
.gcq-mem-top{display:flex;align-items:center;flex-wrap:wrap;gap:4px;min-width:0}
.gcq-mem-name{font-size:13px;font-weight:600;line-height:19px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.gcq-mem-role{font-size:11.5px;line-height:17px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.gcq-mem-direction{font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-tertiary);margin-top:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.gcq-mem-actions{display:flex;flex-direction:column;align-items:center;gap:0;flex:none;opacity:.5}
.gcq-mem:hover .gcq-mem-actions,.gcq-mem:focus-within .gcq-mem-actions{opacity:1}
.gcq-mem-actions .gc-icon-btn{width:22px;height:22px}
.gcq-member-foot{flex:none;display:flex;gap:6px;padding:10px 12px 14px;border-top:0.5px solid var(--dsw-alias-border-l1)}
.gcq-member-foot .gc-btn{flex:1 1 0;min-width:0;min-height:28px;padding:3px 6px;justify-content:center;white-space:nowrap;font-size:11.5px}
.gcq-member-menu{position:fixed;z-index:10050;min-width:124px;padding:4px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-2));box-shadow:0 6px 20px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.gcq-member-menu-item{display:flex;align-items:center;width:100%;height:28px;padding:0 10px;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;text-align:left;white-space:nowrap;cursor:pointer}
.gcq-member-menu-item:hover,.gcq-member-menu-item:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gcq-stage-center{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:36px 24px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:21px}
.gcq-stage-center-title{font-size:15px;font-weight:650;line-height:23px;color:var(--dsw-alias-label-primary)}
.gcq-welcome-ico{display:flex;align-items:center;justify-content:center;width:76px;height:76px;border-radius:26px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);margin-bottom:6px}
.gcq-welcome .gc-btn{margin-top:8px}
/* task drawer: a separate surface that pops out below the chat header; the same header button closes it */
.gcq-task-drawer{position:absolute;inset:0;z-index:32;display:flex;flex-direction:column;min-height:0;min-width:0;background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-base));border-left:0.5px solid var(--dsw-alias-border-l2);box-shadow:-14px 0 36px color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);animation:gcq-slide .16s ease-out}
@keyframes gcq-slide{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:none}}
.gcq-task-headbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 18px 11px;border-bottom:0.5px solid var(--dsw-alias-border-l1);flex:none}
.gcq-task-title{display:inline-flex;align-items:center;gap:7px;font-size:15px;font-weight:650;line-height:23px;color:var(--dsw-alias-label-primary)}
.gcq-task-title .gc-ico{color:var(--dsw-alias-brand-primary)}
.gcq-task-total{display:inline-flex;align-items:center;justify-content:center;height:18px;min-width:20px;padding:0 6px;border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:500;line-height:18px;font-variant-numeric:tabular-nums}
.gcq-task-esc-hint{font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary)}
.gcq-task-layout{flex:1 1 auto;min-height:0;min-width:0;display:flex;overflow:hidden}
.gcq-task-side{width:min(390px,43%);min-width:300px;flex:none;display:flex;flex-direction:column;min-height:0;border-right:0.5px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base)) 38%,var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-base)))}
.gcq-task-side-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:11px 14px 6px}
.gcq-task-detail{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.gcq-task-detail>.gc-detail{flex:1 1 auto;min-height:0}
.gcq-task-detail .gc-detail-scroll{padding:16px 20px 12px}
.gcq-task-detail .gc-detail-foot{padding:10px 20px 14px}
.gcq-task-detail .gc-entry{padding:10px 0}
.gcq-task-empty{flex:1 1 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:32px;text-align:center;color:var(--dsw-alias-label-tertiary)}
.gcq-pending-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:650;line-height:18px;color:var(--dsw-alias-state-business-primary,var(--dsw-alias-label-secondary));margin:1px 0 8px}
.gcq-pending-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary));flex:none}
.gcq-pending-card{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));padding:11px 12px;margin-bottom:10px}
.gcq-task-sec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 1px 8px;margin-top:2px}
.gcq-task-sec-title{font-size:12.5px;font-weight:650;line-height:19px;color:var(--dsw-alias-label-secondary)}
.gcq-task-rows{display:flex;flex-direction:column;min-width:0}
.gcq-task-rows .gc-task-row{padding:9px 8px;border-radius:8px;border-bottom:0.5px solid var(--dsw-alias-border-l1);grid-template-columns:42px minmax(0,1fr) auto}
.gcq-task-rows .gc-task-row:last-child{border-bottom:0}
.gcq-task-rows .gc-task-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.gcq-task-rows .gc-task-row[aria-current="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2))}
.gcq-task-pager{padding:8px 6px 11px;border-top:0.5px solid var(--dsw-alias-border-l1);flex:none}
.gcq-task-side .gc-task-tools{padding:0 0 9px}
.gcq-task-side .gc-card{margin-bottom:9px}
.gcq-task-detail .gc-detail-title{font-size:15px}
@media (max-width:1240px){.gcq-member-rail{width:238px}.gcq-rail{width:236px}}
@media (max-width:1040px){.gcq-member-rail{display:none}.gcq-rail{width:220px}.gcq-composer-tip{display:none}}
@media (max-width:820px){.gcq-rail{width:180px}.gcq-task-side{min-width:250px;width:46%}.gcq-chat-scroll{padding:14px 14px 8px}.gcq-composer{padding:6px 12px 12px}.gcq-member-scroll{display:none}}
@media (prefers-reduced-motion:reduce){.gcq-task-drawer{animation:none}.gcq-chat-scroll{scroll-behavior:auto}}
/* QQ-style grid alignment + onboarding polish */
.gcq-stage-grid{flex:1 1 auto;min-height:0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr) 276px;grid-template-rows:auto minmax(0,1fr)}
.gcq-stage-grid>.gcq-chat-header{grid-column:1;grid-row:1}
.gcq-stage-grid>.gcq-stage-body{grid-column:1;grid-row:2}
.gcq-stage-grid>.gcq-member-rail{grid-column:2;grid-row:1 / span 2;width:auto}
.gcq-rail-head{min-height:68px;padding:0 12px 0 18px;align-items:center}
.gcq-member-head{min-height:68px;padding:0 14px 0 16px;align-items:center;border-bottom:0.5px solid var(--dsw-alias-border-l1)}
.gcq-member-foot{padding:10px 12px 16px}
.gcq-member-foot .gc-btn{min-height:32px}
.gcq-member-warn{color:var(--dsw-alias-label-secondary)}
.gcq-conv-preview{display:block;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.gcq-send:disabled{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);border:0.5px solid var(--dsw-alias-border-l1);opacity:1;cursor:default}
.gcq-onboard-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;margin-top:8px}
.gcq-member-empty{display:flex;align-items:flex-start;gap:8px;line-height:19px;text-align:left}
@media (max-width:1240px){.gcq-stage-grid{grid-template-columns:minmax(0,1fr) 238px}}
@media (max-width:1040px){.gcq-stage-grid{grid-template-columns:minmax(0,1fr)}.gcq-stage-grid>.gcq-member-rail{display:none}}
@media (max-width:820px){.gcq-stage-grid{grid-template-columns:minmax(0,1fr)}}
.gcq-task-drawer{background:var(--dsw-alias-bg-base)}
.gcq-task-headbar{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-base)));border-bottom-color:var(--dsw-alias-border-l2)}
.gcq-task-side{background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,var(--dsw-alias-bg-base));border-right-color:var(--dsw-alias-border-l2)}
.gcq-task-detail{background:var(--dsw-alias-bg-base)}
.gcq-task-detail .gc-detail-brief{background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 72%,var(--dsw-alias-bg-base));border:0.5px solid var(--dsw-alias-border-l1)}
.gcq-task-drawer .gc-task-tools{color:var(--dsw-alias-label-secondary)}
.gcq-task-empty .gcq-chat-empty-hint{color:var(--dsw-alias-label-secondary);max-width:300px}
.gcq-mem-actions{flex-direction:row;align-items:center;gap:0;margin-top:1px;opacity:.65}
.gcq-mem-actions .gc-icon-btn{width:21px;height:21px}
.gcq-member-foot{padding-bottom:24px}
.gcq-task-rows .gc-task-row{grid-template-columns:42px minmax(0,1fr);align-items:start}
.gcq-task-row-meta{display:flex;align-items:center;gap:6px;min-width:0;margin-top:2px}
.gcq-task-row-meta .gc-task-owner{flex:1 1 auto;min-width:0}
.gcq-task-row-meta .gc-tag{flex:none}
.gcq-chip{color:var(--dsw-alias-label-secondary)}
.gcq-chip-brand{color:color-mix(in srgb,var(--dsw-alias-brand-primary) 72%,var(--dsw-alias-label-primary))}
.gcq-chip-ok{color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 58%,var(--dsw-alias-label-primary))}
.gcq-chip-warn{color:color-mix(in srgb,var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)) 55%,var(--dsw-alias-label-primary))}
.gcq-mrow .gc-route-ok,.gcq-route-status .gc-route-ok{color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 58%,var(--dsw-alias-label-primary))}
.gcq-mrow .gc-route-fail,.gcq-route-status .gc-route-fail{color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 70%,var(--dsw-alias-label-primary))}
.gcq-mem-role,.gcq-mem-direction,.gcq-composer-tip,.gcq-task-esc-hint,.gcq-member-count,.gcq-mrow .gc-route,.gcq-route-status .gc-route,.gcq-chat-empty-hint{color:var(--dsw-alias-label-secondary)}
.gcq-task-drawer .gc-card-hint,.gcq-task-drawer .gc-card-meta,.gcq-task-drawer .gc-task-owner,.gcq-task-drawer .gc-entry-id,.gcq-task-drawer .gc-task-id{color:var(--dsw-alias-label-secondary)}
/* native-looking dialogs (all modals) + the large paginated pull-session picker */
.gcq-overlay{z-index:10020;padding:24px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent)}
.gcq-dialog{display:flex;flex-direction:column;width:min(500px,94vw);max-height:calc(100vh - 48px);padding:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l2);border-radius:16px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 18px 56px color-mix(in srgb,var(--dsw-alias-label-primary) 22%,transparent)}
.gcq-dialog-wide{width:min(620px,94vw)}
.gcq-dialog-pull{width:min(780px,94vw);max-height:calc(100vh - 48px)}
.gcq-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:20px 24px 12px;flex:none}
.gcq-dialog-title{margin:0;font-size:18px;line-height:26px;font-weight:650;letter-spacing:.1px;color:var(--dsw-alias-label-primary)}
.gcq-dialog-close{width:30px;height:30px;border-radius:8px;color:var(--dsw-alias-label-secondary)}
.gcq-dialog-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.gcq-dialog-body{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}
.gcq-dialog:not(.gcq-dialog-pull) .gcq-dialog-body{display:block;overflow-y:auto;padding:0 24px 22px}
.gcq-dialog .gc-dialog-hint{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);margin:0 0 14px}
.gcq-dialog .gc-dialog-actions{gap:10px;margin-top:18px}
.gcq-dialog .gc-btn{min-height:36px;padding:6px 15px;border-radius:10px;font-size:13px;line-height:20px}
.gcq-dialog .gc-field{gap:6px;margin-bottom:12px}
.gcq-dialog .gc-label{font-size:13px;line-height:19px;font-weight:500;color:var(--dsw-alias-label-primary)}
.gcq-dialog .gc-input,.gcq-dialog .gc-textarea-input{min-height:38px;padding:8px 11px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13.5px;line-height:20px}
.gcq-dialog .gc-textarea-input{min-height:86px}
.gcq-dialog .gc-input::placeholder,.gcq-dialog .gc-textarea-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.85}
.gcq-dialog .gc-input:focus,.gcq-dialog .gc-textarea-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}
.gcq-dialog .gc-check{display:inline-flex;align-items:center;gap:8px;margin:2px 0 0;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 55%,var(--dsw-alias-bg-base));font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);cursor:pointer}
.gcq-dialog .gc-check input{width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary)}
.gcq-dialog .gc-warn{margin:10px 0 0;font-size:12.5px;line-height:19px}
.gcq-dialog .gc-empty{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.gcq-dialog-pull .gcq-dialog-body{padding:0;display:flex;flex-direction:column}
.gcq-pull-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:0 24px 6px}
.gcq-dialog-desc{margin:0 0 16px !important}
.gcq-pull-section{margin-bottom:14px}
.gcq-pull-section-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.gcq-pull-label{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary)}
.gcq-pull-total{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gcq-pull-sessions{display:flex;flex-direction:column;gap:8px}
.gcq-pull-item{display:flex;flex:none;align-items:center;gap:12px;width:100%;min-height:68px;padding:11px 14px;margin:0;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:border-color .12s,background-color .12s,box-shadow .12s}
.gcq-pull-item:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 55%,var(--dsw-alias-bg-base))}
.gcq-pull-item[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-base));box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.gcq-pull-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.gcq-pull-ico{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:11px;flex:none;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary)}
.gcq-pull-item[aria-pressed="true"] .gcq-pull-ico{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,var(--dsw-alias-bg-base))}
.gcq-pull-text{display:flex;flex:1 1 auto;flex-direction:column;gap:3px;min-width:0}
.gcq-pull-title{display:block;flex:none;font-size:14.5px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gcq-pull-meta{display:flex;align-items:center;gap:8px;min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.gcq-pull-where{display:inline-flex;align-items:center;gap:4px;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.gcq-pull-where .gc-ico{color:var(--dsw-alias-label-secondary)}
.gcq-pull-id{flex:none;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;line-height:17px;color:var(--dsw-alias-label-secondary)}
.gcq-pull-check{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;border:1.5px solid var(--dsw-alias-border-l2);border-radius:50%;background:transparent;color:transparent;transition:border-color .12s,background-color .12s,color .12s}
.gcq-pull-item[aria-pressed="true"] .gcq-pull-check{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-on-brand,var(--dsw-alias-bg-base))}
.gcq-pull-pager{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px;margin-top:10px}
.gcq-pull-range{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gcq-pull-page-btns{display:flex;align-items:center;gap:6px;flex:none}
.gcq-pull-page-btn{display:inline-flex;align-items:center;justify-content:center;min-width:56px;height:30px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.gcq-pull-page-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.gcq-pull-page-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.gcq-pull-page-btn:disabled{color:var(--dsw-alias-label-tertiary);opacity:.55;cursor:default}
.gcq-pull-page-info{min-width:44px;text-align:center;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gcq-pull-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:190px;padding:22px;border:1px dashed var(--dsw-alias-border-l2);border-radius:12px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px;text-align:center}
.gcq-pull-empty .gc-ico{color:var(--dsw-alias-label-secondary)}
.gcq-pull-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.gcq-pull-form .gc-field{margin-bottom:0}
.gcq-pull-note{margin:7px 2px 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.gcq-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex:none;padding:14px 24px 20px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.gcq-dialog-foot .gc-btn-primary{min-width:96px}
@media (max-width:600px){.gcq-overlay{padding:12px}.gcq-dialog-pull{width:94vw}.gcq-pull-body{padding:0 16px 6px}.gcq-dialog-head{padding:16px 16px 10px}.gcq-dialog-foot{padding:12px 16px 16px}.gcq-pull-form{grid-template-columns:minmax(0,1fr)}.gcq-pull-meta{flex-wrap:wrap}.gcq-pull-pager{flex-wrap:wrap}}
.gcq-pull-item{border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 16%,var(--dsw-alias-bg-base))}
.gcq-pull-check{border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,var(--dsw-alias-bg-base))}
.gcq-dialog .gc-input,.gcq-dialog .gc-textarea-input{border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 16%,var(--dsw-alias-bg-base))}
.gcq-dialog .gc-input::placeholder,.gcq-dialog .gc-textarea-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:1}
.gcq-dialog .gc-btn:not(.gc-btn-primary){border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 14%,var(--dsw-alias-bg-base))}
.gcq-dialog .gc-btn-primary:disabled{opacity:1;background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-secondary);border-color:transparent}
.gcq-pull-page-btn{border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 14%,var(--dsw-alias-bg-base))}
`

    async function request(subpath, init) {
      const options = { credentials: 'same-origin', cache: 'no-store', ...(init ?? {}) }
      const headers = { Accept: 'application/json' }
      if (options.body !== undefined) headers['Content-Type'] = 'application/json'
      options.headers = { ...headers, ...(options.headers ?? {}) }
      let response
      try { response = await fetch(API + subpath, options) } catch (error) { throw new Error(error instanceof Error ? error.message : String(error)) }
      const text = await response.text()
      let data
      try { data = text.length > 0 ? JSON.parse(text) : {} } catch { throw new Error(`接口返回了非 JSON 响应（HTTP ${response.status}）`) }
      if (!response.ok || data?.ok === false) throw new Error(data?.error || `请求失败（HTTP ${response.status}）`)
      return data
    }
    // Task ids are digits; encode them but keep zero-padded strings intact.
    const api = {
      groups: () => request('/state'),
      state: groupId => request('/state?groupId=' + encodeURIComponent(groupId)),
      createGroup: name => request('/group/create', { method: 'POST', body: JSON.stringify({ name }) }),
      renameGroup: (groupId, name) => request('/group/rename', { method: 'POST', body: JSON.stringify({ groupId, name }) }),
      addMember: payload => request('/member/add', { method: 'POST', body: JSON.stringify(payload) }),
      createMember: payload => request('/member/create', { method: 'POST', body: JSON.stringify(payload) }),
      updateMember: payload => request('/member/update', { method: 'POST', body: JSON.stringify(payload) }),
      removeMember: memberId => request('/member/remove', { method: 'POST', body: JSON.stringify({ memberId }) }),
      sessions: () => request('/sessions'),
      messages: groupId => request('/messages?groupId=' + encodeURIComponent(groupId)),
      messagesAfter: (groupId, after) => request('/messages?groupId=' + encodeURIComponent(groupId) + '&after=' + after),
      send: (groupId, text) => request('/message/send', { method: 'POST', body: JSON.stringify({ groupId, text }) }),
      tasks: (groupId, limit, offset, state, mine) => request(`/tasks?groupId=${encodeURIComponent(groupId)}&limit=${limit}&offset=${offset}${state ? '&state=' + encodeURIComponent(state) : ''}${mine ? '&mine=1' : ''}`),
      taskPage: (taskId, limit, before) => request(`/task?taskId=${encodeURIComponent(taskId)}&limit=${limit}${before ? '&before=' + encodeURIComponent(before) : ''}`),
      task: taskId => request('/task?taskId=' + encodeURIComponent(taskId)),
      confirm: (taskId, confirm) => request('/task/confirm', { method: 'POST', body: JSON.stringify({ taskId, confirm }) }),
      review: (taskId, action, text) => request('/task/review', { method: 'POST', body: JSON.stringify({ taskId, action, text }) }),
      comment: (taskId, text) => request('/task/comment', { method: 'POST', body: JSON.stringify({ taskId, text }) }),
      cancelTask: taskId => request('/task/cancel', { method: 'POST', body: JSON.stringify({ taskId }) }),
      notifications: after => request('/notifications' + (after === null ? '' : '?after=' + after)),
    }
    const messageOf = error => (error instanceof Error ? error.message : String(error))
    const STATE_TONE = { awaiting_confirm: 'gc-tag-warn', open: 'gc-tag-brand', in_progress: 'gc-tag-brand', submitted: 'gc-tag-warn', returned: 'gc-tag-err', done: 'gc-tag-ok', cancelled: '' }
    const STATE_KEY = { awaiting_confirm: 'stateAwaiting', open: 'stateOpen', in_progress: 'stateInProgress', submitted: 'stateSubmitted', returned: 'stateReturned', done: 'stateDone', cancelled: 'stateCancelled' }
    const KIND_KEY = { claim: 'kindClaim', progress: 'kindProgress', question: 'kindQuestion', reply: 'kindReply', delivery: 'kindDelivery', accepted: 'kindAccepted', rejected: 'kindRejected', comment: 'kindComment' }

    function formatTime(ms) {
      if (!Number.isFinite(ms)) return ''
      const d = new Date(ms)
      const now = new Date()
      const pad = n => String(n).padStart(2, '0')
      const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
      if (d.toDateString() === now.toDateString()) return hm
      return `${d.getMonth() + 1}/${d.getDate()} ${hm}`
    }
    /** Host `t` is a bound function, not a plain dictionary. */
    function stateLabel(t, state) { return t(STATE_KEY[state] ?? 'stateAwaiting') || state }
    /** Role is free text now; an unset role falls back to a neutral label. */
    function roleLabel(t, role) { return typeof role === 'string' && role.length > 0 ? role : t('roleUnset') }
    function kindLabel(t, kind) { return t(KIND_KEY[kind] ?? 'kindComment') || kind }
    const AVATAR_TONES = ['#4F86F7', '#2FA77A', '#D4842A', '#9B6BE8', '#D85C8A', '#2E9BB8']
    /** Deterministic pastel tone per display name, used only for avatars. */
    function avatarTone(name) {
      const value = String(name ?? '')
      let hash = 0
      for (let index = 0; index < value.length; index++) hash = (hash * 31 + value.charCodeAt(index)) >>> 0
      return { '--gcq-tone': AVATAR_TONES[hash % AVATAR_TONES.length] }
    }
    function initialOf(name, t) {
      const value = String(name ?? '').trim()
      return value.length > 0 ? Array.from(value)[0].toUpperCase() : '?'
    }
    function oneLine(text, max = 88) {
      const value = String(text ?? '').replace(/\s+/g, ' ').trim()
      return value.length > max ? value.slice(0, max) + '…' : value
    }
    function folderName(cwd) {
      const value = typeof cwd === 'string' ? cwd.trim().replace(/[\\/]+$/, '') : ''
      if (value.length === 0) return '—'
      const parts = value.split(/[\\/]+/)
      return parts[parts.length - 1] || value
    }
    function shortSessionId(id) {
      const value = String(id ?? '')
      if (value.startsWith('session-') && value.length > 20) return `session-${value.slice(8, 14)}…${value.slice(-6)}`
      return value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value
    }
    const extraZh = {
      railTitle: 'Agent 群聊', memberCount: '{n} 位成员', noCoordinatorShort: '未设管家', tasksButton: '任务', taskCenter: '群任务',
      taskCenterHint: '待确认任务、分派与验收交付都在这里处理。', taskListTitle: '任务列表', taskSelectHint: '从左侧选择一个任务查看说明与进度。',
      mentionAction: '提及', mentionUserHint: '通知用户本人', composerTip: 'Enter 发送 · Shift+Enter 换行', noMessagesHint: '在下方输入消息；输入 @ 选择成员，或右键右侧成员选择「提及」；不 @ 任何人由管家接手。',
      closeTasks: '收起群任务', refreshDone: '已刷新', taskFilterReset: '重置筛选', tasksOpenHint: '点击上方「任务」按钮可收起', viewDetail: '查看详情',
      onboardTitle: '先添加成员，再开始群聊', onboardHint: '新建一个成员，或拉取已有会话加入群聊。', noMembersHint: '还没有成员。', taskEmptyTitle: '还没有任务', taskEmptyHint: '在群里向管家提需求，确认后任务会出现在这里。',
      sessionsTotal: '共 {n} 个会话', sessionsRange: '第 {from}–{to} 条，共 {n} 个会话', sessionPagination: '会话分页',
    }
    const extraEn = {
      railTitle: 'Agent groups', memberCount: '{n} members', noCoordinatorShort: 'No coordinator', tasksButton: 'Tasks', taskCenter: 'Group tasks',
      taskCenterHint: 'Pending confirmations, assignments and delivery reviews are all handled here.', taskListTitle: 'Task list', taskSelectHint: 'Select a task on the left to view its brief and progress.',
      mentionAction: 'Mention', mentionUserHint: 'Notify the user', composerTip: 'Enter to send · Shift+Enter for a new line', noMessagesHint: 'Type a message below. Type @ to pick a member, or right-click a member on the right and choose Mention; without @ the coordinator takes it.',
      closeTasks: 'Collapse group tasks', refreshDone: 'Refreshed', taskFilterReset: 'Reset filters', tasksOpenHint: 'Click the Tasks button above to collapse', viewDetail: 'View details',
      onboardTitle: 'Add members to start chatting', onboardHint: 'Create a member, or pull an existing session into the group.', noMembersHint: 'No members yet.', taskEmptyTitle: 'No tasks yet', taskEmptyHint: 'Tell the coordinator what you need in the group; confirmed tasks will show up here.',
      sessionsTotal: '{n} sessions', sessionsRange: '{from}–{to} of {n} sessions', sessionPagination: 'Session pages',
    }
    Object.assign(zh, extraZh); Object.assign(en, extraEn)

    function Icon(props) {
      const size = props.size ?? 15
      const common = { className: 'gc-ico', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
      switch (props.name) {
        case 'group': return h('svg', common, h('path', { d: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h4l1.6 1.7h7.4A1.5 1.5 0 0 1 20 8.2v9.3a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z' }), h('circle', { cx: 9.2, cy: 11.2, r: 1.4 }), h('circle', { cx: 14.8, cy: 11.2, r: 1.4 }), h('path', { d: 'M7 16.2c.6-1.1 1.5-1.6 2.7-1.6M17 16.2c-.6-1.1-1.5-1.6-2.7-1.6' }))
        case 'plus': return h('svg', common, h('path', { d: 'M12 5v14M5 12h14' }))
        case 'close': return h('svg', common, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
        case 'send': return h('svg', common, h('path', { d: 'M4.5 11.5L20 4l-6.4 16-2.8-6.6zM10.8 13.4L20 4' }))
        case 'user': return h('svg', common, h('circle', { cx: 12, cy: 8.4, r: 3.4 }), h('path', { d: 'M5 19.5c.9-3.4 3.3-5.2 7-5.2s6.1 1.8 7 5.2' }))
        case 'refresh': return h('svg', common, h('path', { d: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4' }))
        case 'copy': return h('svg', common, h('rect', { x: 8.5, y: 8.5, width: 11, height: 11, rx: 2 }), h('path', { d: 'M15.5 8.5v-1A2 2 0 0 0 13.5 5.5h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h1' }))
        case 'chevron': return h('svg', common, h('path', { d: 'M9 6l6 6-6 6' }))
        case 'edit': return h('svg', common, h('path', { d: 'M4.5 19.5l4.2-1 9.6-9.6a1.8 1.8 0 0 0 0-2.6l-.6-.6a1.8 1.8 0 0 0-2.6 0L5.5 15.3z' }))
        case 'trash': return h('svg', common, h('path', { d: 'M5 7h14M9.5 7V4.8h5V7M7 7l.8 12.2h8.4L17 7M10 10.5v5.5M14 10.5v5.5' }))
        case 'tasks': return h('svg', common, h('rect', { x: 5, y: 4.5, width: 14, height: 16, rx: 2.2 }), h('path', { d: 'M9 4.5V3.3h6v1.2M8.8 10h6.4M8.8 13.6h6.4M8.8 17.2h3.6' }))
        case 'bell': return h('svg', common, h('path', { d: 'M6.2 16.2h11.6l-1.2-1.8v-4.2a4.6 4.6 0 0 0-9.2 0v4.2zM10 18.6a2.2 2.2 0 0 0 4 0' }))
        case 'message': return h('svg', common, h('path', { d: 'M4.5 5.5h15v10.2h-8.4L6.8 19v-3.3H4.5z' }), h('path', { d: 'M8.4 9.6h7.2M8.4 12.6h4.6' }))
        case 'check': return h('svg', common, h('path', { d: 'M5 12.6l4.3 4.3L19 7.5' }))
        default: return null
      }
    }

    function Modal(props) {
      const { t, title, onClose, children, wide, size } = props
      const dialogRef = useRef(null)
      useEffect(() => {
        const onKey = event => { if (event.key === 'Escape') onClose() }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [onClose])
      useEffect(() => {
        const el = dialogRef.current
        const first = el?.querySelector('input,textarea,select,button:not(.gc-modal-close)')
        try { first?.focus() } catch { /* focus is best effort */ }
      }, [])
      const sizeClass = size === 'pull' ? ' gcq-dialog-pull' : wide ? ' gcq-dialog-wide' : ''
      return h('div', { className: 'gc-overlay gcq-overlay', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('div', { ref: dialogRef, className: `gc-dialog gcq-dialog${sizeClass}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
          h('div', { className: 'gcq-dialog-head' },
            h('h3', { className: 'gc-dialog-title gcq-dialog-title' }, title),
            h('button', { type: 'button', className: 'gc-icon-btn gcq-dialog-close gc-modal-close', 'aria-label': t('close'), onClick: onClose }, h(Icon, { name: 'close', size: 16 }))),
          h('div', { className: 'gcq-dialog-body' }, children)))
    }

    function Field(props) {
      return h('label', { className: 'gc-field' },
        h('span', { className: 'gc-label' }, props.label),
        props.children,
        props.hint ? h('span', { className: 'gc-hint' }, props.hint) : null)
    }

    function Page(props) {
      const host = props.host
      const t = (host && typeof host.t === 'function' ? host.t : props.t) || (key => key)
      const [groups, setGroups] = useState(null)
      const [selectedId, setSelectedId] = useState(null)
      const [detail, setDetail] = useState(null)
      const [messages, setMessages] = useState([])
      const [fatal, setFatal] = useState(null)
      const [toasts, setToasts] = useState([])
      const [dialog, setDialog] = useState(null)
      const [taskOpen, setTaskOpen] = useState(false)
      const [memberMenu, setMemberMenu] = useState(null)
      const [mentionSuggest, setMentionSuggest] = useState(null)
      const [mentionIndex, setMentionIndex] = useState(0)
      const [draft, setDraft] = useState('')
      const [sending, setSending] = useState(false)
      const [routeInfo, setRouteInfo] = useState(null)
      const [tasks, setTasks] = useState({ items: [], total: 0 })
      const [taskLimit, setTaskLimit] = useState(20)
      const [taskOffset, setTaskOffset] = useState(0)
      const [taskState, setTaskState] = useState('')
      const [taskMine, setTaskMine] = useState(false)
      const [selectedTask, setSelectedTask] = useState(null)
      const [entryPages, setEntryPages] = useState({ items: [], hasMore: false })
      const [reviewNote, setReviewNote] = useState('')
      const [commentText, setCommentText] = useState('')
      const [busy, setBusy] = useState(null)
      const [tick, setTick] = useState(0)
      const [expandedBrief, setExpandedBrief] = useState({})
      const [notices, setNotices] = useState([])
      const [noticeCursor, setNoticeCursor] = useState(null)
      const timer = useRef(null)
      const draftRef = useRef(null)
      const lastMessageIdRef = useRef(0)
      const noticeCursorRef = useRef(null)
      const noticeTimerRef = useRef(null)
      const mountedRef = useRef(true)
      useEffect(() => () => { mountedRef.current = false; if (noticeTimerRef.current) { window.clearTimeout(noticeTimerRef.current); noticeTimerRef.current = null } }, [])

      const toast = (text, tone = '') => {
        const id = Math.random().toString(36).slice(2) + Date.now()
        setToasts(items => [...items.slice(-2), { id, text, tone }])
        window.setTimeout(() => setToasts(items => items.filter(item => item.id !== id)), 3600)
      }

      async function loadGroups() {
        try {
          const value = await api.groups()
          setGroups(value.groups)
          setFatal(null)
          // QQ-style: open the newest/first conversation automatically instead of an empty stage.
          setSelectedId(previous => (previous && value.groups.some(item => item.id === previous)) ? previous : (value.groups[0]?.id ?? null))
          return value.groups
        } catch (error) { setFatal(messageOf(error)); return null }
      }
      async function loadGroup(groupId) {
        try {
          const value = await api.state(groupId)
          setDetail(value)
          if (value.tasks) setTasks({ items: value.tasks.tasks, total: value.tasks.total })
          setGroups(items => Array.isArray(items) ? items.map(item => item.id === groupId ? {
            ...item,
            name: value.group.name,
            memberCount: value.members.length,
            coordinatorName: value.members.find(member => member.isCoordinator)?.name ?? null,
          } : item) : items)
          setFatal(null)
        } catch (error) { setFatal(messageOf(error)) }
      }
      async function loadMessages(groupId, reset = false) {
        try {
          if (reset) { const value = await api.messages(groupId); setMessages(value.messages); lastMessageIdRef.current = value.messages.at(-1)?.id ?? 0; return }
          const latest = lastMessageIdRef.current
          if (latest > 0) { const value = await api.messagesAfter(groupId, latest); if (value.messages.length > 0) { setMessages(items => [...items, ...value.messages]); lastMessageIdRef.current = value.messages.at(-1).id } }
        } catch (error) { /* polling errors are retried on the next tick */ }
      }
      async function loadTasks(groupId, limit, offset, state, mine) {
        try { const value = await api.tasks(groupId, limit, offset, state, mine); setTasks({ items: value.tasks, total: value.total }); return value } catch (error) { toast(messageOf(error), 'error'); return null }
      }
      async function loadTaskDetail(taskId) {
        try { const value = await api.taskPage(taskId, 30); setSelectedTask(value.task); setEntryPages({ items: value.entries, hasMore: value.hasMore === true, nextBeforeId: value.nextBeforeId }); setReviewNote(''); setCommentText(''); setExpandedBrief(prev => ({ ...prev, [taskId]: prev[taskId] ?? false })) } catch (error) { toast(messageOf(error), 'error') }
      }
      async function loadEarlier() {
        const first = entryPages.items[0]
        if (!first) return
        try {
          const value = await api.taskPage(selectedTask.id, 30, first.id)
          setEntryPages(prev => ({ items: [...value.entries, ...prev.items], hasMore: value.hasMore === true, nextBeforeId: value.nextBeforeId }))
        } catch (error) { toast(messageOf(error), 'error') }
      }

      async function pollNotifications() {
        try {
          const first = noticeCursorRef.current === null
          const value = first ? await api.notifications(null) : await api.notifications(noticeCursorRef.current)
          if (!mountedRef.current) return
          if (first) {
            noticeCursorRef.current = value.cursor
            setNoticeCursor(value.cursor)
            return
          }
          if (value.items.length > 0) {
            setNotices(items => [...items, ...value.items].slice(-20))
            noticeCursorRef.current = value.cursor
            setNoticeCursor(value.cursor)
          }
        } catch { /* transient; retry on next poll */ }
      }
      useEffect(() => {
        void pollNotifications()
        const timerId = window.setInterval(() => { if (document.visibilityState !== 'hidden') void pollNotifications() }, 3500)
        return () => window.clearInterval(timerId)
      }, [])
      useEffect(() => { if (notices.length > 0 && !dialog) { noticeTimerRef.current = window.setTimeout(() => { noticeTimerRef.current = null }, 4000) } return () => { if (noticeTimerRef.current) { window.clearTimeout(noticeTimerRef.current); noticeTimerRef.current = null } } }, [notices.length])

      useEffect(() => { void loadGroups() }, [])
      useEffect(() => {
        if (!selectedId) { setDetail(null); setMessages([]); setSelectedTask(null); return }
        setTaskOpen(false)
        setMemberMenu(null)
        setMentionSuggest(null)
        setMentionIndex(0)
        setDetail(null)
        setMessages([]); setSelectedTask(null); setEntryPages({ items: [], hasMore: false }); lastMessageIdRef.current = 0
        setTaskOffset(0)
        void loadGroup(selectedId)
        void loadMessages(selectedId, true)
      }, [selectedId])
      useEffect(() => {
        if (!selectedId) return
        let alive = true
        const poll = async () => {
          if (!alive) return
          if (document.visibilityState !== 'hidden') {
            try { const value = await api.state(selectedId); if (alive) { setDetail(value); if (selectedTask) { const fresh = await api.task(selectedTask.id); if (alive) setSelectedTask(fresh.task) } } } catch { /* transient */ }
            try {
              const latest = lastMessageIdRef.current
              if (latest > 0) { const value = await api.messagesAfter(selectedId, latest); if (alive && value.messages.length > 0) { setMessages(items => { const seen = new Set(items.map(m => m.id)); return [...items, ...value.messages.filter(m => !seen.has(m.id))] }); lastMessageIdRef.current = value.messages.at(-1).id } }
            } catch { /* transient */ }
          }
        }
        timer.current = window.setInterval(poll, 1800)
        return () => { alive = false; if (timer.current) window.clearInterval(timer.current) }
      }, [selectedId, selectedTask?.id])
      useEffect(() => {
        if (!selectedId) return
        let alive = true
        const run = async () => {
          const value = await api.tasks(selectedId, taskLimit, taskOffset, taskState, taskMine)
          if (alive) setTasks({ items: value.tasks, total: value.total })
        }
        void run().catch(error => { if (alive) toast(messageOf(error), 'error') })
        return () => { alive = false }
      }, [selectedId, taskLimit, taskOffset, tick, taskState, taskMine])

      // Live poll also refreshes the current task page and pending confirmation cards.
      useEffect(() => {
        if (!selectedId) return
        let alive = true
        const timerId = window.setInterval(() => {
          if (document.visibilityState === 'hidden') return
          if (selectedTask) return
          api.tasks(selectedId, taskLimit, taskOffset, taskState, taskMine).then(value => { if (alive && !selectedTask) setTasks({ items: value.tasks, total: value.total }) }).catch(() => {})
        }, 2600)
        return () => { alive = false; window.clearInterval(timerId) }
      }, [selectedId, taskLimit, taskOffset, selectedTask?.id, taskState, taskMine])

      // Escape closes only the task drawer (when no modal dialog is open); the header button remains the primary toggle.
      useEffect(() => {
        if (!taskOpen) return undefined
        const onKey = event => { if (event.key === 'Escape' && dialog === null) setTaskOpen(false) }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [taskOpen, dialog])

      // @dxy修改 2026-12-22: close the member context menu and @ suggestion popup on outside press, Escape, scroll, resize or blur
      useEffect(() => {
        if (memberMenu === null && mentionSuggest === null) return undefined
        const onPointerDown = event => {
          const target = event.target
          const inMenu = target && typeof target.closest === 'function' && target.closest('.gcq-member-menu') !== null
          const inSuggest = target && typeof target.closest === 'function' && target.closest('.gcq-mention-suggest, .gcq-textarea') !== null
          if ((memberMenu !== null && inMenu) || (mentionSuggest !== null && inSuggest)) return
          setMemberMenu(null)
          setMentionSuggest(null)
          setMentionIndex(0)
        }
        const onKey = event => { if (event.key === 'Escape') { setMemberMenu(null); setMentionSuggest(null); setMentionIndex(0) } }
        const onDismiss = () => { setMemberMenu(null); setMentionSuggest(null); setMentionIndex(0) }
        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('resize', onDismiss)
        window.addEventListener('blur', onDismiss)
        window.addEventListener('scroll', onDismiss, true)
        document.addEventListener('keydown', onKey)
        return () => {
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('resize', onDismiss)
          window.removeEventListener('blur', onDismiss)
          window.removeEventListener('scroll', onDismiss, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [memberMenu, mentionSuggest])

      const members = detail?.members ?? []
      const group = groups?.find(item => item.id === selectedId) ?? null
      const coordinator = members.find(member => member.isCoordinator === true)
      // Pending confirmations stay visible at the top of the task surface regardless of list filters.
      const pendingTasks = (detail?.tasks?.tasks ?? []).filter(task => task.state === 'awaiting_confirm')
      const totalPages = Math.max(1, Math.ceil(tasks.total / taskLimit))
      const currentPage = Math.floor(taskOffset / taskLimit) + 1
      const chatMessages = messages.filter(message => !message.kind || message.kind === 'message')
      // The header badge reflects every pending draft known to the group detail, independent of list filters.
      const pendingCount = pendingTasks.length

      function closeMentionSuggest() {
        setMentionSuggest(null)
        setMentionIndex(0)
      }

      // @dxy 2026-12-22: open the @ picker for the token at the caret
      function updateMentionSuggest(value, caret) {
        const text = typeof value === 'string' ? value : ''
        const pos = typeof caret === 'number' ? caret : text.length
        if (pos <= 0) { closeMentionSuggest(); return }
        const at = text.lastIndexOf('@', pos - 1)
        if (at < 0) { closeMentionSuggest(); return }
        const query = text.slice(at + 1, pos)
        if (/[\s@]/.test(query)) { closeMentionSuggest(); return }
        setMentionSuggest({ at, caret: pos, query })
        setMentionIndex(0)
      }

      // @dxy 2026-12-22: return @mention spans so Backspace/Delete can remove a whole token at once
      function mentionRanges(text) {
        const value = typeof text === 'string' ? text : ''
        const names = [...new Set([...members.map(member => member.name), t('userMention'), '用户', 'user', '群主'].filter(name => typeof name === 'string' && name.length > 0))].sort((left, right) => right.length - left.length)
        if (names.length === 0) return []
        const pattern = new RegExp(`@(?:${names.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![A-Za-z0-9_-])`, 'gi')
        return Array.from(value.matchAll(pattern), match => ({ start: match.index, end: match.index + match[0].length }))
      }

      // @dxy 2026-12-22: treat @name as one atomic token; remove it together with one trailing space, never character by character
      function deleteMentionToken(event) {
        if (event.nativeEvent?.isComposing) return false
        const el = event.currentTarget
        if (typeof el.selectionStart !== 'number' || el.selectionStart !== el.selectionEnd) return false
        const caret = el.selectionStart
        const value = el.value
        for (const range of mentionRanges(value)) {
          if (event.key === 'Backspace') {
            if (range.start < caret && caret <= range.end) {
              const next = value.slice(0, range.start) + value.slice(range.end)
              setDraft(next)
              setRouteInfo(null)
              closeMentionSuggest()
              window.requestAnimationFrame(() => { try { el.focus(); el.setSelectionRange(range.start, range.start) } catch { /* ignore */ } })
              return true
            }
            if (caret === range.end + 1 && /[ \t]/.test(value[range.end] ?? '')) {
              const next = value.slice(0, range.start) + value.slice(caret)
              setDraft(next)
              setRouteInfo(null)
              closeMentionSuggest()
              window.requestAnimationFrame(() => { try { el.focus(); el.setSelectionRange(range.start, range.start) } catch { /* ignore */ } })
              return true
            }
          } else if (event.key === 'Delete' && range.start <= caret && caret < range.end) {
            const end = range.end < value.length && /[ \t]/.test(value[range.end]) ? range.end + 1 : range.end
            const next = value.slice(0, range.start) + value.slice(end)
            setDraft(next)
            setRouteInfo(null)
            closeMentionSuggest()
            window.requestAnimationFrame(() => { try { el.focus(); el.setSelectionRange(range.start, range.start) } catch { /* ignore */ } })
            return true
          }
        }
        return false
      }

      function insertMention(name, range = null) {
        const el = draftRef.current
        const current = draft
        const token = `@${name} `
        const activeRange = range ?? (el && typeof el.selectionStart === 'number' && document.activeElement === el ? { at: el.selectionStart, caret: el.selectionEnd } : null)
        if (activeRange !== null) {
          const start = activeRange.at
          const end = activeRange.caret
          const next = current.slice(0, start) + token + current.slice(end)
          setDraft(next)
          closeMentionSuggest()
          setRouteInfo(null)
          window.requestAnimationFrame(() => { try { el?.focus(); el?.setSelectionRange(start + token.length, start + token.length) } catch { /* ignore */ } })
        } else {
          setDraft(prefix => (prefix.length > 0 && !/\s$/.test(prefix) ? prefix + ' ' : prefix) + token)
          closeMentionSuggest()
          setRouteInfo(null)
          window.requestAnimationFrame(() => { try { const target = draftRef.current; target?.focus(); const end = target?.value?.length ?? 0; target?.setSelectionRange?.(end, end) } catch { /* optional */ } })
        }
      }

      // @dxy修改 2026-12-22: right-click a member (including the coordinator) to insert an @mention token without changing the native input structure
      function openMemberMenu(event, member) {
        event.preventDefault()
        event.stopPropagation()
        const width = 136
        const height = 44
        closeMentionSuggest()
        setMemberMenu({
          memberId: member.id,
          name: member.name,
          left: Math.max(8, Math.min(event.clientX, (typeof window !== 'undefined' ? window.innerWidth : 1024) - width - 8)),
          top: Math.max(8, Math.min(event.clientY, (typeof window !== 'undefined' ? window.innerHeight : 768) - height - 8)),
        })
      }

      function mentionOptions() {
        if (mentionSuggest === null) return []
        const query = mentionSuggest.query.trim().toLowerCase()
        const options = members
          .filter(member => member.name.toLowerCase().includes(query))
          .map(member => ({
            key: member.id,
            name: member.name,
            detail: `${roleLabel(t, member.role)}${member.isCoordinator ? ' · ' + t('coordinatorTag') : ''}`,
          }))
        const userName = t('userMention')
        if (userName.toLowerCase().includes(query) || '用户'.includes(query) || 'user'.includes(query)) {
          options.push({ key: '__user__', name: userName, detail: t('mentionUserHint') })
        }
        return options
      }

      function chooseMention(candidate) {
        if (candidate === undefined) return
        insertMention(candidate.name, mentionSuggest === null ? null : { at: mentionSuggest.at, caret: mentionSuggest.caret })
      }

      async function sendMessage() {
        const text = draft.trim()
        if (!text) { toast(t('messageEmpty'), 'error'); return }
        if (!selectedId || sending) return
        setSending(true)
        try {
          const result = await api.send(selectedId, text)
          setDraft('')
          closeMentionSuggest()
          setMemberMenu(null)
          setRouteInfo({ messageId: result.message.id, deliveries: result.deliveries })
          lastMessageIdRef.current = Math.max(lastMessageIdRef.current, result.message.id)
          setMessages(items => items.some(m => m.id === result.message.id) ? items : [...items, result.message])
          setGroups(items => Array.isArray(items) ? items.map(item => item.id === selectedId ? {
            ...item,
            lastMessage: { id: result.message.id, senderType: 'user', senderName: '用户', text: result.message.text.slice(0, 160), createdAt: result.message.createdAt },
          } : item) : items)
          if (result.message.id > lastMessageIdRef.current) lastMessageIdRef.current = result.message.id
        } catch (error) { toast(messageOf(error), 'error') } finally { setSending(false) }
      }

      async function runAction(key, fn, okText) {
        if (busy) return
        setBusy(key)
        try { await fn(); if (okText) toast(okText, 'ok') } catch (error) { toast(messageOf(error), 'error') } finally { setBusy(null) }
      }

      async function confirmTask(taskId, confirm) {
        await runAction('confirm:' + taskId, async () => {
          const result = await api.confirm(taskId, confirm)
          setTick(x => x + 1)
          await Promise.all([loadGroup(selectedId), loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine)])
          if (selectedTask?.id === taskId) await loadTaskDetail(taskId)
          if (confirm) {
            const failed = (result.deliveries ?? []).filter(d => d.delivered === false)
            if (failed.length > 0) toast(t('notWoken'), 'error')
          }
        })
      }

      async function submitReview(action) {
        if (!selectedTask) return
        const text = reviewNote.trim()
        if (action === 'rejected' && text.length === 0) { toast(t('reviewNoteRequired'), 'error'); return }
        await runAction('review', async () => {
          const result = await api.review(selectedTask.id, action, text)
          setReviewNote('')
          await Promise.all([loadTaskDetail(selectedTask.id), loadGroup(selectedId), loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine)])
          const failed = (result.deliveries ?? []).filter(d => d.delivered === false)
          if (failed.length > 0) toast(t('notWoken'), 'error')
        }, action === 'accepted' ? t('reviewAccepted') : t('reviewRejected'))
      }

      async function submitComment() {
        if (!selectedTask) return
        const text = commentText.trim()
        if (!text) return
        await runAction('comment', async () => {
          await api.comment(selectedTask.id, text)
          setCommentText('')
          await Promise.all([loadTaskDetail(selectedTask.id), loadGroup(selectedId)])
        })
      }

      async function cancelTask(taskId, active) {
        if (active) { setDialog({ type: 'cancelTask', taskId }); return }
        await runAction('cancel:' + taskId, async () => {
          await api.cancelTask(taskId)
          setTick(x => x + 1)
          await Promise.all([loadGroup(selectedId), loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine)])
          if (selectedTask?.id === taskId) await loadTaskDetail(taskId)
        })
      }
      async function confirmCancelActiveTask() {
        const taskId = dialog.taskId
        setDialog(null)
        await runAction('cancel:' + taskId, async () => {
          await api.cancelTask(taskId)
          setTick(x => x + 1)
          await Promise.all([loadGroup(selectedId), loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine)])
          if (selectedTask?.id === taskId) await loadTaskDetail(taskId)
        })
      }

      async function pickDirectory() {
        try {
          const dir = await host.pickDirectory()
          if (typeof dir !== 'string' || dir.length === 0) { toast(t('directoryCanceled')); return }
          setDialog(d => d ? { ...d, cwd: dir, error: null } : d)
        } catch { toast(t('directoryFailed'), 'error') }
      }

      // ---------- dialogs ----------
      function openCreateGroup() { setDialog({ type: 'group', value: '', error: null }) }
      function openRenameGroup() { setDialog({ type: 'group', mode: 'rename', value: group?.name ?? '', error: null }) }
      function openPullDialog() { setDialog({ type: 'pull', sessions: null, error: null, sessionId: '', name: '', role: '', isCoordinator: false, page: 0, loadError: null }) ; api.sessions().then(value => setDialog(current => current?.type === 'pull' ? { ...current, sessions: value.sessions } : current)).catch(error => setDialog(current => current?.type === 'pull' ? { ...current, sessions: [], loadError: messageOf(error) } : current)) }
      function openCreateMember() { setDialog({ type: 'create', name: '', role: '', isCoordinator: false, direction: '', cwd: '', error: null, busy: false }) }
      function openEditMember(member) { setDialog({ type: 'edit', member, name: member.name, role: member.role, isCoordinator: member.isCoordinator === true, direction: member.direction ?? '', error: null, busy: false }) }

      async function submitGroupDialog() {
        const value = dialog.value?.trim() ?? ''
        if (!value) { setDialog(d => ({ ...d, error: t('groupNameRequired') })); return }
        try {
          if (dialog.mode === 'rename') { await api.renameGroup(selectedId, value); await Promise.all([loadGroups(), loadGroup(selectedId)]) }
          else { const result = await api.createGroup(value); const gs = await loadGroups(); if (result.group) setSelectedId(result.group.id); else if (gs) setSelectedId(gs.at(-1).id) }
          setDialog(null)
        } catch (error) { setDialog(d => ({ ...d, error: messageOf(error) })) }
      }

      async function submitPull() {
        const name = dialog.name?.trim() ?? ''
        if (!dialog.sessionId) { setDialog(d => ({ ...d, error: t('sessionRequired') })); return }
        if (!name) { setDialog(d => ({ ...d, error: t('memberNameRequired') })); return }
        setDialog(d => ({ ...d, busy: true, error: null }))
        try {
          const target = dialog.sessions.find(s => s.id === dialog.sessionId)
          await api.addMember({ groupId: selectedId, sessionId: dialog.sessionId, name: name || target?.title || '成员', role: dialog.role, isCoordinator: dialog.isCoordinator === true })
          setDialog(null); await loadGroup(selectedId)
        } catch (error) { setDialog(d => ({ ...d, busy: false, error: messageOf(error) })) }
      }

      async function submitNewMember() {
        const name = dialog.name?.trim() ?? ''
        const direction = dialog.direction?.trim() ?? ''
        if (!name) { setDialog(d => ({ ...d, error: t('memberNameRequired') })); return }
        if (!direction && !dialog.isCoordinator) { setDialog(d => ({ ...d, error: t('directionRequired') })); return }
        setDialog(d => ({ ...d, busy: true, error: null }))
        try {
          await api.createMember({ groupId: selectedId, name, role: dialog.role, isCoordinator: dialog.isCoordinator === true, direction, cwd: dialog.cwd?.trim() || undefined })
          setDialog(null); await loadGroup(selectedId)
        } catch (error) { setDialog(d => ({ ...d, busy: false, error: messageOf(error) })) }
      }

      async function submitEditMember() {
        setDialog(d => ({ ...d, busy: true, error: null }))
        try {
          await api.updateMember({ memberId: dialog.member.id, name: dialog.name, role: dialog.role, isCoordinator: dialog.isCoordinator === true, ...(dialog.member.kind === 'created' ? { direction: dialog.direction } : {}) })
          setDialog(null); await loadGroup(selectedId)
        } catch (error) { setDialog(d => ({ ...d, busy: false, error: messageOf(error) })) }
      }

      async function removeMember(member) {
        setDialog({ type: 'remove', member })
      }
      async function confirmRemoveMember() {
        const member = dialog.member
        setDialog(null)
        await runAction('remove:' + member.id, async () => { await api.removeMember(member.id); await loadGroup(selectedId) })
      }

      function copyId(sessionId) {
        const done = () => toast(t('copied'), 'ok')
        if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(sessionId).then(done, () => toast(t('copyFailed'), 'error')) }
        else {
          try { const ta = document.createElement('textarea'); ta.value = sessionId; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done() } catch { toast(t('copyFailed'), 'error') }
        }
      }

      // ---------- render helpers ----------
      function dialogView() {
        if (!dialog) return null
        if (dialog.type === 'group') {
          return h(Modal, { t, title: dialog.mode === 'rename' ? t('renameGroupTitle') : t('newGroupTitle'), onClose: () => setDialog(null) },
            h(Field, { label: t('groupName') }, h('input', { className: 'gc-input', value: dialog.value, placeholder: t('groupNamePlaceholder'), 'aria-label': t('groupName'), onChange: event => setDialog(d => ({ ...d, value: event.target.value, error: null })), onKeyDown: event => { if (event.key === 'Enter') void submitGroupDialog() } })),
            dialog.error ? h('div', { className: 'gc-warn', role: 'alert' }, dialog.error) : null,
            h('div', { className: 'gc-dialog-actions' }, h('button', { type: 'button', className: 'gc-btn', onClick: () => setDialog(null) }, t('cancel')), h('button', { type: 'button', className: 'gc-btn gc-btn-primary', onClick: () => void submitGroupDialog() }, t('confirm'))))
        }
        if (dialog.type === 'pull') {
          const available = (dialog.sessions ?? []).filter(s => !s.boundGroupId)
          const pageSize = 6
          const total = available.length
          const totalPages = Math.max(1, Math.ceil(total / pageSize))
          const page = Math.min(Math.max(0, dialog.page ?? 0), totalPages - 1)
          const start = page * pageSize
          const pageItems = available.slice(start, start + pageSize)
          const goPage = next => setDialog(d => d && d.type === 'pull' ? { ...d, page: next } : d)
          return h(Modal, { t, title: t('addMemberTitle'), onClose: () => setDialog(null), size: 'pull' },
            h('div', { className: 'gcq-pull-body' },
              h('p', { className: 'gc-dialog-hint gcq-dialog-desc' }, t('pulledHint')),
              h('div', { className: 'gcq-pull-section' },
                h('div', { className: 'gcq-pull-section-head' },
                  h('span', { className: 'gcq-pull-label' }, t('chooseSession')),
                  total > 0 ? h('span', { className: 'gcq-pull-total' }, t('sessionsTotal').replace('{n}', String(total))) : null),
                dialog.sessions === null
                  ? h('div', { className: 'gcq-pull-empty' }, h(Icon, { name: 'refresh', size: 22 }), h('span', null, t('loading')))
                  : available.length === 0
                    ? h('div', { className: 'gcq-pull-empty' }, h(Icon, { name: 'group', size: 24 }), h('span', null, dialog.loadError ?? t('noAvailableSessions')))
                    : h(React.Fragment, null,
                      h('div', { className: 'gcq-pull-sessions gc-modal-focus', role: 'group', 'aria-label': t('chooseSession'), tabIndex: -1 },
                        pageItems.map(s => h('button', { key: s.id, type: 'button', className: 'gcq-pull-item', 'aria-pressed': dialog.sessionId === s.id, onClick: () => setDialog(d => d && d.type === 'pull' ? { ...d, sessionId: s.id, error: null } : d) },
                          h('span', { className: 'gcq-pull-ico', 'aria-hidden': true }, h(Icon, { name: 'message', size: 18 })),
                          h('span', { className: 'gcq-pull-text' },
                            h('span', { className: 'gcq-pull-title', title: s.displayTitle || s.title || s.id }, s.displayTitle || s.title || s.id),
                            h('span', { className: 'gcq-pull-meta' },
                              h('span', { className: 'gcq-pull-where', title: s.cwd ?? '' }, h(Icon, { name: 'group', size: 12 }), folderName(s.cwd)),
                              h('span', { className: 'gcq-pull-id', title: s.id }, shortSessionId(s.id)))),
                          h('span', { className: 'gcq-pull-check', 'aria-hidden': true }, h(Icon, { name: 'check', size: 13 }))))),
                      totalPages > 1 ? h('div', { className: 'gcq-pull-pager', role: 'navigation', 'aria-label': t('sessionPagination') },
                        h('span', { className: 'gcq-pull-range' }, t('sessionsRange').replace('{from}', String(start + 1)).replace('{to}', String(Math.min(start + pageSize, total))).replace('{n}', String(total))),
                        h('div', { className: 'gcq-pull-page-btns' },
                          h('button', { type: 'button', className: 'gcq-pull-page-btn', disabled: page <= 0, onClick: () => goPage(page - 1) }, t('pagePrev')),
                          h('span', { className: 'gcq-pull-page-info' }, `${page + 1} / ${totalPages}`),
                          h('button', { type: 'button', className: 'gcq-pull-page-btn', disabled: page >= totalPages - 1, onClick: () => goPage(page + 1) }, t('pageNext')))) : null)),
              h('div', { className: 'gcq-pull-section' },
                h('div', { className: 'gcq-pull-form' },
                  h(Field, { label: t('memberName') }, h('input', { className: 'gc-input', value: dialog.name, placeholder: t('memberNamePlaceholder'), 'aria-label': t('memberName'), onChange: event => setDialog(d => ({ ...d, name: event.target.value, error: null })) })),
                  h(Field, { label: t('role') }, h('input', { className: 'gc-input', value: dialog.role, placeholder: t('rolePlaceholder'), 'aria-label': t('role'), onChange: event => setDialog(d => ({ ...d, role: event.target.value, error: null })) }))),
                h('label', { className: 'gc-check' }, h('input', { type: 'checkbox', checked: dialog.isCoordinator === true, onChange: event => setDialog(d => ({ ...d, isCoordinator: event.target.checked, error: null })) }), t('isCoordinator')),
                h('p', { className: 'gcq-pull-note' }, t('coordinatorHint'))),
              dialog.error ? h('div', { className: 'gc-warn', role: 'alert' }, dialog.error) : null),
            h('div', { className: 'gcq-dialog-foot' },
              h('button', { type: 'button', className: 'gc-btn', onClick: () => setDialog(null) }, t('cancel')),
              h('button', { type: 'button', className: 'gc-btn gc-btn-primary', disabled: dialog.busy === true || dialog.sessions === null || !dialog.sessionId || !String(dialog.name ?? '').trim(), onClick: () => void submitPull() }, dialog.busy === true ? t('actionBusy') : t('addMemberSubmit'))))
        }
        if (dialog.type === 'create') {
          return h(Modal, { t, title: t('newMemberTitle'), onClose: () => setDialog(null), wide: true },
            h('p', { className: 'gc-dialog-hint' }, t('createdHint')),
            h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: '10px' } },
              h(Field, { label: t('memberName') }, h('input', { className: 'gc-input', value: dialog.name, placeholder: t('memberNamePlaceholder'), 'aria-label': t('memberName'), onChange: event => setDialog(d => ({ ...d, name: event.target.value, error: null })) })),
              h(Field, { label: t('role') }, h('input', { className: 'gc-input', value: dialog.role, placeholder: t('rolePlaceholder'), 'aria-label': t('role'), onChange: event => setDialog(d => ({ ...d, role: event.target.value, error: null })) }))),
            h('label', { className: 'gc-check' }, h('input', { type: 'checkbox', checked: dialog.isCoordinator === true, onChange: event => setDialog(d => ({ ...d, isCoordinator: event.target.checked, error: null })) }), t('isCoordinator')),
            h('p', { className: 'gc-dialog-hint', style: { marginTop: '2px' } }, t('coordinatorHint')),
            h(Field, { label: t('direction') }, h('textarea', { className: 'gc-textarea-input', value: dialog.direction, placeholder: t('directionPlaceholder'), 'aria-label': t('direction'), rows: 4, onChange: event => setDialog(d => ({ ...d, direction: event.target.value, error: null })) })),
            h(Field, { label: t('cwd') }, h('div', { className: 'gc-row' },
              h('input', { className: 'gc-input', value: dialog.cwd, placeholder: t('cwdPlaceholder'), 'aria-label': t('cwd'), onChange: event => setDialog(d => ({ ...d, cwd: event.target.value })) }),
              host?.pickDirectory ? h('button', { type: 'button', className: 'gc-btn', onClick: () => void pickDirectory() }, t('pickDirectory')) : null)),
            dialog.error ? h('div', { className: 'gc-warn', role: 'alert' }, dialog.error) : null,
            h('div', { className: 'gc-dialog-actions' }, h('button', { type: 'button', className: 'gc-btn', onClick: () => setDialog(null) }, t('cancel')), h('button', { type: 'button', className: 'gc-btn gc-btn-primary', disabled: dialog.busy === true, onClick: () => void submitNewMember() }, t('createMemberSubmit'))))
        }
        if (dialog.type === 'remove') {
          return h(Modal, { t, title: t('confirmRemoveTitle'), onClose: () => setDialog(null) },
            h('p', { className: 'gc-dialog-hint' }, t('confirmRemoveMember')),
            h('div', { className: 'gc-dialog-actions' }, h('button', { type: 'button', className: 'gc-btn', onClick: () => setDialog(null) }, t('cancel')), h('button', { type: 'button', className: 'gc-btn gc-btn-danger', onClick: () => void confirmRemoveMember() }, t('removeMember'))))
        }
        if (dialog.type === 'cancelTask') {
          return h(Modal, { t, title: t('confirmCancelTitle'), onClose: () => setDialog(null) },
            h('p', { className: 'gc-dialog-hint' }, t('confirmCancelTask')),
            h('div', { className: 'gc-dialog-actions' }, h('button', { type: 'button', className: 'gc-btn', onClick: () => setDialog(null) }, t('cancel')), h('button', { type: 'button', className: 'gc-btn gc-btn-danger', onClick: () => void confirmCancelActiveTask() }, t('cancelActiveTask'))))
        }
        if (dialog.type === 'notices') {
          const list = dialog.items ?? []
          return h(Modal, { t, title: t('notificationTitle'), onClose: () => setDialog(null) },
            h('p', { className: 'gc-dialog-hint' }, t('notificationHint')),
            list.map(item => h('div', { key: item.id, className: 'gc-notification', role: 'status' }, item.text)),
            h('div', { className: 'gc-dialog-actions' }, h('button', { type: 'button', className: 'gc-btn gc-btn-primary', onClick: () => setDialog(null) }, t('dismiss'))))
        }
        if (dialog.type === 'edit') {
          return h(Modal, { t, title: t('editMemberTitle'), onClose: () => setDialog(null) },
            h(Field, { label: t('memberName') }, h('input', { className: 'gc-input', value: dialog.name, 'aria-label': t('memberName'), onChange: event => setDialog(d => ({ ...d, name: event.target.value, error: null })) })),
            h(Field, { label: t('role') }, h('input', { className: 'gc-input', value: dialog.role, placeholder: t('rolePlaceholder'), 'aria-label': t('role'), onChange: event => setDialog(d => ({ ...d, role: event.target.value, error: null })) })),
            dialog.member.isCoordinator === true ? h('p', { className: 'gc-dialog-hint' }, t('coordinatorHint')) : h('label', { className: 'gc-check' }, h('input', { type: 'checkbox', checked: dialog.isCoordinator === true, onChange: event => setDialog(d => ({ ...d, isCoordinator: event.target.checked, error: null })) }), t('isCoordinator')),
            h('p', { className: 'gc-dialog-hint', style: { marginBottom: '10px' } }, `${t(dialog.member.kind === 'pulled' ? 'kindPulled' : 'kindCreated')}`),
            dialog.member.kind === 'created' ? h(Field, { label: t('direction') }, h('textarea', { className: 'gc-textarea-input', value: dialog.direction, 'aria-label': t('direction'), rows: 4, onChange: event => setDialog(d => ({ ...d, direction: event.target.value, error: null })) })) : null,
            dialog.error ? h('div', { className: 'gc-warn', role: 'alert' }, dialog.error) : null,
            h('div', { className: 'gc-dialog-actions' }, h('button', { type: 'button', className: 'gc-btn', onClick: () => setDialog(null) }, t('cancel')), h('button', { type: 'button', className: 'gc-btn gc-btn-primary', disabled: dialog.busy === true, onClick: () => void submitEditMember() }, t('save'))))
        }
        return null
      }

      function memberView(member) {
        const roleText = roleLabel(t, member.role) + ' · ' + t(member.kind === 'pulled' ? 'kindPulled' : 'kindCreated')
        return h('div', { key: member.id, className: 'gc-member' },
          h('span', { className: `gc-avatar${member.isCoordinator ? ' gc-avatar-coordinator' : ''}`, 'aria-hidden': true }, (member.name || '?').slice(0, 1)),
          h('div', { className: 'gc-member-body' },
            h('div', { className: 'gc-member-line' },
              h('span', { className: 'gc-member-name' }, member.name),
              h('span', { className: `gc-tag${member.isCoordinator ? ' gc-tag-brand' : ''}` }, roleText),
              member.isCoordinator ? h('span', { className: 'gc-tag gc-tag-brand' }, t('coordinatorTag')) : null,
              member.running ? h('span', { className: 'gc-tag gc-tag-running' }, t('running')) : null),
            h('div', { className: 'gc-member-meta' },
              h('span', { className: 'gc-meta-item', title: member.sessionId }, h(Icon, { name: 'copy', size: 11 }), h('button', { type: 'button', className: 'gc-link', onClick: () => copyId(member.sessionId), title: t('copyId') }, member.sessionId.slice(0, 8) + '…')),
              member.cwd ? h('span', { className: 'gc-meta-item', title: member.cwd }, h(Icon, { name: 'group', size: 11 }), h('span', { className: 'gc-meta-text' }, member.cwd)) : null),
            member.kind === 'created' && member.direction ? h('div', { className: 'gc-member-direction' }, member.direction) : null),
          h('div', { className: 'gc-member-actions' },
            h('button', { type: 'button', className: 'gc-icon-btn', title: t('editMember'), 'aria-label': t('editMember'), onClick: () => openEditMember(member) }, h(Icon, { name: 'edit', size: 13 })),
            member.isCoordinator ? null : h('button', { type: 'button', className: 'gc-icon-btn', title: t('removeMember'), 'aria-label': t('removeMember'), onClick: () => void removeMember(member) }, h(Icon, { name: 'trash', size: 13 }))))
      }

      function formatMsgKind(msg) { return msg.senderType === 'user' ? 'gc-msg gc-msg-user' : msg.senderType === 'system' ? 'gc-msg gc-msg-system' : msg.kind === 'task_event' || msg.kind === 'task_draft' || msg.kind === 'task_published' || msg.kind === 'task_message' || msg.kind === 'task_comment' ? 'gc-msg gc-msg-task' : 'gc-msg' }
      function senderName(msg) { return msg.senderType === 'user' ? t('you') : msg.senderType === 'system' ? t('systemLabel') : msg.senderName }
      function senderRole(msg) { if (msg.senderType !== 'member') return ''; const found = members.find(m => m.id === msg.senderMemberId); return found ? roleLabel(t, found.role) : '' }

      function messagesView() {
        return h('div', { className: 'gc-col' },
          h('div', { className: 'gc-col-head' }, h('span', { className: 'gc-col-head-title' }, h(Icon, { name: 'group' }), t('messages'), h('span', { className: 'gc-count' }, messages.length > 0 ? `· ${messages.length}` : ''))),
          h('div', { className: 'gc-col-scroll', ref: el => { if (el) { const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 140; if (nearBottom || messages.length <= 1) el.scrollTop = el.scrollHeight } } },
            messages.length === 0 ? h('div', { className: 'gc-empty' }, t('noMessages')) : messages.map(msg => h('div', { key: msg.id, className: formatMsgKind(msg) },
              h('div', { className: 'gc-msg-head' },
                h('span', { className: 'gc-msg-name' }, senderName(msg)),
                senderRole(msg) ? h('span', { className: 'gc-msg-role' }, senderRole(msg)) : null,
                h('span', { className: 'gc-msg-time' }, formatTime(msg.createdAt))),
              h('div', { className: 'gc-msg-text' }, msg.text),
              msg.kind === 'message' && msg.senderType === 'user' && msg.mentions?.length > 0 ? h('div', { className: 'gc-routes' }, msg.mentions.map(id => { const m = members.find(x => x.id === id); return m ? h('span', { key: id, className: 'gc-route gc-route-ok' }, `@${m.name} ${t('routedTo')}`) : null })) : null))),
          h('div', { className: 'gc-composer' },
            routeInfo ? h('div', { className: 'gc-routes', style: { paddingBottom: '6px' }, role: 'status' }, routeInfo.deliveries.length === 0 ? h('span', { className: 'gc-route gc-route-fail' }, t('noCoordinatorNotice')) : routeInfo.deliveries.map((d, i) => h('span', { key: i, className: `gc-route ${d.delivered ? 'gc-route-ok' : 'gc-route-fail'}` }, d.to ? `@${d.to} ${d.delivered ? t('routedTo') : t('routeFailed')}` : d.error))) : null,
            h('div', { className: 'gc-mention-bar' },
              h('span', { className: 'gc-mention-label' }, t('mentionHint')),
          members.map(m => h('button', { key: m.id, type: 'button', className: 'gc-mention-chip', onClick: () => insertMention(m.name) }, `@${m.name}`)),
          h('button', { type: 'button', className: 'gc-mention-chip', onClick: () => insertMention(t('userMention')) }, `@${t('userMention')}`)),
            h('div', { className: 'gc-composer-row' },
              h('textarea', { ref: draftRef, className: 'gc-textarea', rows: 1, value: draft, placeholder: t('composerPlaceholder'), 'aria-label': t('composerPlaceholder'), onChange: event => { setDraft(event.target.value); setRouteInfo(null) }, onKeyDown: event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) { event.preventDefault(); void sendMessage() } } }),
              h('button', { type: 'button', className: 'gc-btn gc-btn-primary', disabled: sending || draft.trim().length === 0, onClick: () => void sendMessage() }, sending ? t('sending') : t('send')))))
      }

      function tasksView() {
        return h('div', { className: 'gc-col' },
          h('div', { className: 'gc-col-head' }, h('span', { className: 'gc-col-head-title' }, t('tasks'), h('span', { className: 'gc-count' }, t('tasksCount').replace('{n}', String(tasks.total)))),
            tasks.total > taskLimit ? h('span', { className: 'gc-count' }, t('pageInfo').replace('{page}', String(currentPage)).replace('{pages}', String(totalPages))) : null),
          h('div', { style: { padding: '0 14px' } },
            pendingTasks.length > 0 ? h('div', null,
              h('div', { className: 'gc-col-head', style: { padding: '6px 0 4px', color: 'var(--dsw-alias-state-business-primary, var(--dsw-alias-label-secondary))' } }, `${t('pendingConfirm')} · ${pendingTasks.length}`),
              pendingTasks.map(task => h('div', { key: task.id, className: 'gc-card' },
                h('div', { className: 'gc-card-title' }, `#${task.id} ${task.title}`),
                h('div', { className: 'gc-card-meta' }, h('span', null, `${task.publisher} → ${task.assignee}`), h('span', null, stateLabel(t, task.state))),
                task.brief || task.briefPreview ? h('div', { className: 'gc-card-brief' }, (() => { const body = task.brief ?? task.briefPreview ?? ''; return expandedBrief[task.id] || body.length <= 180 ? body : body.slice(0, 180) + '…' })()) : null,
                (task.brief ?? task.briefPreview ?? '').length > 180 ? h('div', { className: 'gc-card-actions', style: { marginTop: '2px' } }, h('button', { type: 'button', className: 'gc-link', onClick: () => setExpandedBrief(prev => ({ ...prev, [task.id]: !prev[task.id] })) }, expandedBrief[task.id] ? t('briefLess') : t('briefMore'))) : null,
                task.briefPreview ? h('div', { className: 'gc-card-hint' }, t('publishNote')) : null,
                h('div', { className: 'gc-card-hint' }, t('confirmHint')),
                h('div', { className: 'gc-card-actions' },
                  h('button', { type: 'button', className: 'gc-btn gc-btn-primary gc-btn-sm', disabled: busy === 'confirm:' + task.id, onClick: () => void confirmTask(task.id, true) }, t('confirmPublish')),
                  h('button', { type: 'button', className: 'gc-btn gc-btn-sm', disabled: busy === 'confirm:' + task.id, onClick: () => void confirmTask(task.id, false) }, t('cancelDraft')))))) : null),
          h('div', { className: 'gc-task-tools', style: { padding: '0 14px' } },
            h('button', { type: 'button', className: 'gc-tab', 'aria-selected': !taskState && !taskMine, onClick: () => { setSelectedTask(null); setTaskState(''); setTaskMine(false); setTaskOffset(0) } }, t('stateFilterAll')),
            h('select', { className: 'gc-select', 'aria-label': t('stateCol'), value: taskState, onChange: event => { setSelectedTask(null); setTaskState(event.target.value); setTaskOffset(0) } },
              h('option', { value: '' }, t('stateAll')),
              ['awaiting_confirm', 'open', 'in_progress', 'submitted', 'returned', 'done', 'cancelled'].map(state => h('option', { key: state, value: state }, stateLabel(t, state)))),
            h('label', { className: 'gc-link', style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' } },
              h('input', { type: 'checkbox', checked: taskMine, onChange: event => { setSelectedTask(null); setTaskMine(event.target.checked); setTaskOffset(0) } }), t('stateFilterMine')),
            h('span', { style: { flex: '1 1 auto' } }),
            h('button', { type: 'button', className: 'gc-icon-btn', title: t('refresh'), 'aria-label': t('refresh'), onClick: () => { setTick(x => x + 1); void loadGroup(selectedId); void loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine) } }, h(Icon, { name: 'refresh', size: 13 }))),
          h('div', { className: 'gc-task-list', role: 'list', 'aria-label': t('tasks') },
            tasks.items.length === 0 ? h('div', { className: 'gc-empty' }, t('noTasks')) : tasks.items.map(task => h('button', { key: task.id, type: 'button', className: 'gc-task-row', role: 'listitem', 'aria-current': selectedTask?.id === task.id, onClick: () => { setSelectedTask(null); void loadTaskDetail(task.id) } },
              h('span', { className: 'gc-task-id' }, `#${task.id}`),
              h('span', { className: 'gc-task-main' },
                h('span', { className: 'gc-task-title', title: task.title }, task.title),
                h('span', { className: 'gc-task-owner' }, `${task.publisher} → ${task.assignee} · ${formatTime(task.updatedAt)}`)),
              h('span', { className: 'gc-task-right' }, h('span', { className: `gc-tag ${STATE_TONE[task.state] ?? ''}` }, stateLabel(t, task.state)))))),
          tasks.total > taskLimit ? h('div', { className: 'gc-pager' },
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', disabled: taskOffset <= 0, onClick: () => setTaskOffset(Math.max(0, taskOffset - taskLimit)) }, t('pagePrev')),
            h('span', null, t('pageInfo').replace('{page}', String(currentPage)).replace('{pages}', String(totalPages))),
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', disabled: taskOffset + taskLimit >= tasks.total, onClick: () => setTaskOffset(taskOffset + taskLimit) }, t('pageNext'))) : null)
      }

      function detailView() {
        if (!selectedTask) return null
        const task = selectedTask
        const active = task.state !== 'done' && task.state !== 'cancelled'
        return h('div', { className: 'gc-col' },
          h('div', { className: 'gc-col-head' },
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', onClick: () => { setSelectedTask(null) } }, t('backToList')),
            h('button', { type: 'button', className: 'gc-icon-btn', title: t('taskClose'), 'aria-label': t('taskClose'), onClick: () => { setSelectedTask(null) } }, h(Icon, { name: 'close', size: 13 }))),
          h('div', { className: 'gc-detail-scroll' },
            h('div', { className: 'gc-detail-title' }, `#${task.id} ${task.title}`),
            h('div', { className: 'gc-card-meta', style: { marginTop: '4px' } },
              h('span', { className: `gc-tag ${STATE_TONE[task.state] ?? ''}` }, stateLabel(t, task.state)),
              h('span', null, `${task.publisher} → ${task.assignee}`),
              task.round > 0 ? h('span', null, `R${task.round}`) : null,
              h('span', null, formatTime(task.updatedAt))),
            h('div', { className: 'gc-label', style: { marginTop: '8px' } }, t('brief')),
            h('div', { className: 'gc-detail-brief' }, task.brief),
            h('div', { className: 'gc-label', style: { marginTop: '8px' } }, `${t('entries')} · ${entryPages.items.length}`),
            entryPages.hasMore ? h('div', { className: 'gc-load-more' }, h('button', { type: 'button', className: 'gc-btn gc-btn-sm', onClick: () => void loadEarlier() }, t('loadMoreEntries'))) : null,
            entryPages.items.length === 0 ? h('div', { className: 'gc-empty', style: { padding: '8px 0' } }, t('noEntries')) : entryPages.items.map(entry => h('div', { key: entry.id, className: 'gc-entry' },
              h('div', { className: 'gc-entry-head' }, h('span', { className: 'gc-entry-id' }, `#${entry.id}`), h('span', { className: 'gc-entry-author' }, entry.author), h('span', { className: 'gc-tag' }, kindLabel(t, entry.kind)), h('span', { className: 'gc-msg-time' }, formatTime(entry.at))),
              h('div', { className: 'gc-entry-body' }, entry.body)))),
          task.canReview ? h('div', { className: 'gc-detail-foot' },
            h('label', { className: 'gc-label' }, t('reviewNote')),
            h('textarea', { className: 'gc-textarea-input', style: { minHeight: '54px' }, rows: 2, value: reviewNote, placeholder: t('reviewNotePlaceholder'), 'aria-label': t('reviewNote'), onChange: event => setReviewNote(event.target.value) }),
            h('div', { className: 'gc-card-actions', style: { marginTop: '0' } },
              h('button', { type: 'button', className: 'gc-btn gc-btn-primary', disabled: busy === 'review', onClick: () => void submitReview('accepted') }, t('reviewAccept')),
              h('button', { type: 'button', className: 'gc-btn gc-btn-danger', disabled: busy === 'review', onClick: () => void submitReview('rejected') }, t('reviewReject')))) : task.state === 'submitted' ? h('div', { className: 'gc-card-hint', style: { padding: '6px 14px' } }, t('readOnlyReview')) : null,
          active ? h('div', { className: 'gc-detail-foot' },
            h('div', { style: { display: 'flex', gap: '6px', alignItems: 'flex-end' } },
              h('textarea', { className: 'gc-textarea', rows: 1, value: commentText, placeholder: t('commentPlaceholder'), 'aria-label': t('commentPlaceholder'), onChange: event => setCommentText(event.target.value) }),
              h('button', { type: 'button', className: 'gc-btn', disabled: busy === 'comment' || commentText.trim().length === 0, onClick: () => void submitComment() }, t('addComment'))),
            h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', className: 'gc-btn gc-btn-sm gc-btn-danger', disabled: busy === 'cancel:' + task.id, onClick: () => void cancelTask(task.id, true) }, t('cancelActiveTask')))) : null
        )
      }

      function mainView() {
        if (groups === null) return h('div', { className: 'gc-center' }, fatal ? `${t('errorLoad')}: ${fatal}` : t('loading'))
        if (fatal && !detail) return h('div', { className: 'gc-center' }, h('div', { className: 'gc-center-title gc-error' }, t('errorLoad')), h('div', null, fatal))
        if (!group) return h('div', { className: 'gc-center' }, h('div', { className: 'gc-center-title' }, t('emptyTitle')), h('div', null, t('emptyHint')))
        if (!detail) return h('div', { className: 'gc-center' }, t('loading'))
        const head = h('div', { className: 'gc-head' },
          h('div', { className: 'gc-head-title' }, h('span', null, group.name), h('button', { type: 'button', className: 'gc-icon-btn', title: t('renameGroup'), 'aria-label': t('renameGroup'), onClick: openRenameGroup }, h(Icon, { name: 'edit', size: 13 }))),
          h('div', { className: 'gc-head-actions' },
            h('button', { type: 'button', className: 'gc-icon-btn', title: t('refresh'), 'aria-label': t('refresh'), onClick: () => { void loadGroups(); void loadGroup(selectedId); void loadTasks(selectedId, taskLimit, taskOffset); if (selectedTask) void loadTaskDetail(selectedTask.id) } }, h(Icon, { name: 'refresh' }))))
        const membersCol = h('div', { className: 'gc-col' },
          h('div', { className: 'gc-col-head' },
            h('span', { className: 'gc-col-head-title' }, t('members'), h('span', { className: 'gc-count' }, members.length > 0 ? `· ${members.length}` : '')),
            h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } },
              h('button', { type: 'button', className: 'gc-btn gc-btn-sm', onClick: openPullDialog }, h(Icon, { name: 'plus', size: 12 }), t('addMember')),
              h('button', { type: 'button', className: 'gc-btn gc-btn-sm', onClick: openCreateMember }, h(Icon, { name: 'plus', size: 12 }), t('newMember')))),
          h('div', { className: 'gc-col-scroll' },
            !coordinator ? h('div', { className: 'gc-notice', style: { margin: '0 0 8px' } }, t('coordinatorOnly')) : null,
            members.length === 0 ? h('div', { className: 'gc-empty' }, t('noMembers')) : members.map(memberView),
            h('div', { style: { height: '10px' } })))
        const columns = selectedTask
          ? h('div', { className: 'gc-columns gc-columns-detail' }, messagesView(), detailView())
          : h('div', { className: 'gc-columns' }, messagesView(), membersCol, tasksView())
        return h('div', { className: 'gc-main' }, head, fatal ? h('div', { className: 'gc-notice gc-error', role: 'alert' }, fatal) : null, columns)
      }

      function groupsNav() {
        if (groups === null) return h('div', { className: 'gc-empty' }, t('loading'))
        if (groups.length === 0) return h('div', { className: 'gc-empty' }, t('emptyHint'))
        return groups.map(item => h('button', { key: item.id, type: 'button', className: 'gc-group-row', 'aria-current': item.id === selectedId ? 'true' : undefined, onClick: () => { setSelectedId(item.id); setRouteInfo(null); setDraft(''); setTaskState(''); setTaskOffset(0) } },
          h(Icon, { name: 'group' }), h('span', { className: 'gc-group-name' }, item.name)))
      }

      // ---------- QQ-style shell: conversation list / chat bubbles / member rail ----------
      function selectConversation(groupId) {
        setSelectedId(groupId)
        setRouteInfo(null)
        setDraft('')
        closeMentionSuggest()
        setMemberMenu(null)
        setTaskOpen(false)
        setTaskState('')
        setTaskMine(false)
        setTaskOffset(0)
        setSelectedTask(null)
      }

      function toggleTasks() {
        if (!selectedId) return
        const next = !taskOpen
        setTaskOpen(next)
        if (next) { setTick(x => x + 1); void loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine) }
      }

      async function refreshCurrent() {
        if (!selectedId) return
        const current = selectedId
        const fresh = await loadGroups()
        // If the group vanished while we were refreshing, loadGroups has already picked another one.
        if (!Array.isArray(fresh) || !fresh.some(item => item.id === current)) return
        void loadGroup(current)
        void loadTasks(current, taskLimit, taskOffset, taskState, taskMine)
        if (selectedTask) void loadTaskDetail(selectedTask.id)
      }

      function renderConversationList() {
        if (groups === null) return h('div', { className: 'gc-empty' }, t('loading'))
        if (groups.length === 0) {
          return h('div', { className: 'gcq-rail-empty' },
            h('div', { className: 'gcq-rail-empty-ico' }, h(Icon, { name: 'group', size: 23 })),
            h('div', { className: 'gcq-rail-empty-title' }, t('emptyTitle')),
            h('div', null, t('emptyHint')))
        }
        return groups.map(item => {
          const active = item.id === selectedId
          let last = null
          if (active && chatMessages.length > 0) {
            const message = chatMessages.at(-1)
            last = { senderType: message.senderType, senderName: message.senderName, text: message.text, createdAt: message.createdAt }
          } else if (item.lastMessage) last = item.lastMessage
          const from = last ? (last.senderType === 'user' ? t('you') : last.senderType === 'system' ? t('systemLabel') : last.senderName) : ''
          const preview = last
            ? `${from}：${oneLine(last.text, 70)}`
            : `${t('memberCount').replace('{n}', String(item.memberCount ?? 0))} · ${t('noMessages')}`
          return h('button', { key: item.id, type: 'button', className: 'gcq-conv', 'aria-current': active ? 'true' : undefined, onClick: () => selectConversation(item.id) },
            h('span', { className: 'gcq-gavatar', style: avatarTone(item.name), 'aria-hidden': true }, initialOf(item.name, t)),
            h('span', { className: 'gcq-conv-body' },
              h('span', { className: 'gcq-conv-top' },
                h('span', { className: 'gcq-conv-name' }, item.name),
                last ? h('span', { className: 'gcq-conv-time' }, formatTime(last.createdAt)) : null),
              h('span', { className: 'gcq-conv-preview' }, preview)))
        })
      }

      function renderChatHeader() {
        const pending = pendingCount > 0
        const subtitle = `${t('memberCount').replace('{n}', String(members.length))} · ${coordinator ? `${t('coordinatorTag')} ${coordinator.name}` : t('noCoordinatorShort')}`
        return h('div', { className: 'gcq-chat-header' },
          h('div', { className: 'gcq-chat-title' },
            h('span', { className: 'gcq-gavatar gcq-gavatar-sm', style: avatarTone(group.name), 'aria-hidden': true }, initialOf(group.name, t)),
            h('div', { className: 'gcq-chat-heading-wrap' },
              h('div', { className: 'gcq-chat-heading-line' },
                h('span', { className: 'gcq-chat-heading' }, group.name),
                h('button', { type: 'button', className: 'gc-icon-btn gcq-rename-btn', title: t('renameGroup'), 'aria-label': t('renameGroup'), onClick: openRenameGroup }, h(Icon, { name: 'edit', size: 12 }))),
              h('div', { className: 'gcq-chat-sub' }, subtitle))),
          h('div', { className: 'gcq-chat-actions' },
            h('button', { type: 'button', className: 'gcq-task-toggle', 'aria-expanded': taskOpen === true, 'aria-label': taskOpen ? `${t('closeTasks')}` : `${t('taskCenter')}`, title: taskOpen ? t('closeTasks') : t('taskCenter'), onClick: toggleTasks },
              h(Icon, { name: 'tasks', size: 15 }),
              h('span', null, t('tasksButton')),
              h('span', { className: `gcq-task-count${pending ? ' gcq-task-count-hot' : ''}` }, String(pending ? pendingCount : tasks.total))),
            h('button', { type: 'button', className: 'gc-icon-btn', title: t('refresh'), 'aria-label': t('refresh'), onClick: refreshCurrent }, h(Icon, { name: 'refresh', size: 15 }))))
      }

      function renderMessageRow(msg) {
        const own = msg.senderType === 'user'
        if (msg.senderType === 'system') return h('div', { key: msg.id, className: 'gcq-mrow gcq-mrow-system' }, h('span', { className: 'gcq-sys' }, msg.text))
        const member = own ? null : members.find(item => item.id === msg.senderMemberId || item.sessionId === msg.senderSessionId)
        const name = own ? t('you') : msg.senderName
        const role = member ? roleLabel(t, member.role) : ''
        const isCoordinator = member?.isCoordinator === true
        // @dxy 2026-12-22: right-click another member's chat message row to @mention that sender
        const sender = own ? null : (member ?? { id: msg.senderMemberId ?? `sender:${msg.senderName}`, name: msg.senderName })
        return h('div', { key: msg.id, className: `gcq-mrow${own ? ' gcq-mrow-own' : ''}`, onContextMenu: sender === null ? undefined : event => openMemberMenu(event, sender) },
          h('span', { className: `gcq-mrow-avatar${own ? ' gcq-mrow-avatar-own' : ''}`, style: own ? undefined : avatarTone(msg.senderName), 'aria-hidden': true }, initialOf(own ? t('you') : msg.senderName, t)),
          h('div', { className: 'gcq-mrow-body' },
            h('div', { className: 'gcq-mrow-meta' },
              h('span', { className: 'gcq-mrow-name' }, name),
              role ? h('span', { className: 'gcq-chip' }, role) : null,
              isCoordinator ? h('span', { className: 'gcq-chip gcq-chip-brand' }, t('coordinatorTag')) : null,
              h('span', { className: 'gcq-mrow-time' }, formatTime(msg.createdAt))),
            h('div', { className: 'gcq-bubble' }, msg.text),
            own && msg.kind === 'message' && msg.mentions?.length > 0 ? h('div', { className: 'gc-routes' }, msg.mentions.map(id => { const target = members.find(item => item.id === id); return target ? h('span', { key: id, className: 'gc-route gc-route-ok' }, `@${target.name} ${t('routedTo')}`) : null })) : null))
      }

      function renderChatStream() {
        if (members.length === 0) {
          return h('div', { className: 'gcq-chat-empty' },
            h('div', { className: 'gcq-chat-empty-ico' }, h(Icon, { name: 'group', size: 30 })),
            h('div', { className: 'gcq-chat-empty-title' }, t('onboardTitle')),
            h('div', { className: 'gcq-chat-empty-hint' }, t('onboardHint')),
            h('div', { className: 'gcq-onboard-actions' },
              h('button', { type: 'button', className: 'gc-btn gc-btn-primary', onClick: openCreateMember }, h(Icon, { name: 'plus', size: 13 }), t('newMember')),
              h('button', { type: 'button', className: 'gc-btn', onClick: openPullDialog }, h(Icon, { name: 'plus', size: 13 }), t('addMember'))))
        }
        if (chatMessages.length === 0) {
          return h('div', { className: 'gcq-chat-empty' },
            h('div', { className: 'gcq-chat-empty-ico' }, h(Icon, { name: 'group', size: 30 })),
            h('div', { className: 'gcq-chat-empty-title' }, t('noMessages')),
            h('div', { className: 'gcq-chat-empty-hint' }, t('noMessagesHint')))
        }
        return chatMessages.map(renderMessageRow)
      }

      function renderComposer() {
        const suggestions = mentionOptions()
        const selectedIndex = suggestions.length === 0 ? 0 : Math.min(Math.max(mentionIndex, 0), suggestions.length - 1)
        return h('div', { className: 'gcq-composer' },
          h('div', { className: 'gcq-composer-box' },
            suggestions.length > 0 ? h('div', { className: 'gcq-mention-suggest', role: 'listbox', 'aria-label': t('mentionHint') },
              suggestions.map((candidate, index) => h('button', {
                key: candidate.key, type: 'button', role: 'option', 'aria-selected': index === selectedIndex,
                className: 'gcq-mention-option' + (index === selectedIndex ? ' gcq-mention-option-active' : ''),
                onMouseDown: event => event.preventDefault(),
                onMouseEnter: () => setMentionIndex(index),
                onClick: () => chooseMention(candidate),
              },
              h('span', { className: 'gcq-mention-option-name' }, `@${candidate.name}`),
              h('span', { className: 'gcq-mention-option-detail' }, candidate.detail)))) : null,
            h('div', { className: 'gcq-composer-tools' },
              h('span', { className: 'gcq-composer-tip' }, t('composerTip'))),
            h('div', { className: 'gcq-input-row' },
              h('textarea', {
                ref: draftRef, className: 'gcq-textarea', rows: Math.min(6, Math.max(1, draft.split('\n').length)), value: draft,
                placeholder: t('composerPlaceholder'), 'aria-label': t('composerPlaceholder'),
                'aria-autocomplete': 'list', 'aria-expanded': suggestions.length > 0,
                onChange: event => {
                  const value = event.target.value
                  setDraft(value)
                  setRouteInfo(null)
                  updateMentionSuggest(value, event.target.selectionStart ?? value.length)
                },
                onSelect: event => { if (mentionSuggest !== null) updateMentionSuggest(event.currentTarget.value, event.currentTarget.selectionStart ?? 0) },
                onKeyDown: event => {
                  if (suggestions.length === 0 && (event.key === 'Backspace' || event.key === 'Delete') && deleteMentionToken(event)) { event.preventDefault(); return }
                  if (!event.nativeEvent?.isComposing && suggestions.length > 0) {
                    if (event.key === 'ArrowDown') { event.preventDefault(); setMentionIndex(selectedIndex >= suggestions.length - 1 ? 0 : selectedIndex + 1); return }
                    if (event.key === 'ArrowUp') { event.preventDefault(); setMentionIndex(selectedIndex <= 0 ? suggestions.length - 1 : selectedIndex - 1); return }
                    if (event.key === 'Escape') { event.preventDefault(); closeMentionSuggest(); return }
                    if (event.key === 'Tab') { event.preventDefault(); chooseMention(suggestions[selectedIndex]); return }
                    if (event.key === 'Enter' && !event.shiftKey) {
                      const candidate = suggestions[selectedIndex]
                      if (candidate.name.toLowerCase() !== (mentionSuggest?.query ?? '').trim().toLowerCase()) { event.preventDefault(); chooseMention(candidate); return }
                      closeMentionSuggest()
                    }
                  }
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) { event.preventDefault(); void sendMessage() }
                },
              }),
              h('button', { type: 'button', className: 'gcq-send', disabled: sending || draft.trim().length === 0, onClick: () => void sendMessage() }, h(Icon, { name: 'send', size: 14 }), sending ? t('sending') : t('send')))),
          routeInfo ? h('div', { className: 'gc-routes gcq-route-status', role: 'status' }, routeInfo.deliveries.length === 0 ? h('span', { className: 'gc-route gc-route-fail' }, t('noCoordinatorNotice')) : routeInfo.deliveries.map((delivery, index) => h('span', { key: index, className: `gc-route ${delivery.delivered ? 'gc-route-ok' : 'gc-route-fail'}` }, delivery.to ? `@${delivery.to} ${delivery.delivered ? t('routedTo') : t('routeFailed')}` : delivery.error))) : null)
      }

      function renderMemberRow(member) {
        const roleText = roleLabel(t, member.role)
        return h('div', { key: member.id, className: 'gcq-mem', title: `${member.name} · ${roleText} · ${member.sessionId}`, onContextMenu: event => openMemberMenu(event, member) },
          h('span', { className: 'gcq-mem-avatar', style: avatarTone(member.name), 'aria-hidden': true }, initialOf(member.name, t)),
          h('div', { className: 'gcq-mem-body' },
            h('div', { className: 'gcq-mem-top' },
              h('span', { className: 'gcq-mem-name' }, member.name),
              member.isCoordinator ? h('span', { className: 'gcq-chip gcq-chip-brand' }, t('coordinatorTag')) : null,
              member.running ? h('span', { className: 'gcq-chip gcq-chip-ok' }, t('running')) : null),
            h('div', { className: 'gcq-mem-role' }, roleText),
            member.kind === 'created' && member.direction ? h('div', { className: 'gcq-mem-direction' }, member.direction) : null),
          h('div', { className: 'gcq-mem-actions' },
            h('button', { type: 'button', className: 'gc-icon-btn', title: t('editMember'), 'aria-label': `${t('editMember')} ${member.name}`, onClick: () => openEditMember(member) }, h(Icon, { name: 'edit', size: 13 })),
            member.isCoordinator ? null : h('button', { type: 'button', className: 'gc-icon-btn', title: t('removeMember'), 'aria-label': `${t('removeMember')} ${member.name}`, onClick: () => void removeMember(member) }, h(Icon, { name: 'trash', size: 13 }))))
      }

      function renderMemberRail() {
        return h('aside', { className: 'gcq-member-rail', 'aria-label': t('members') },
          h('div', { className: 'gcq-member-head' },
            h('span', { className: 'gcq-member-title' }, h(Icon, { name: 'user', size: 14 }), t('members'), h('span', { className: 'gcq-member-count' }, String(members.length)))),
          h('div', { className: 'gcq-member-scroll' },
            members.length === 0
              ? h('div', { className: 'gcq-member-empty' }, h(Icon, { name: 'user', size: 15 }), h('span', null, t('noMembersHint')))
              : h(React.Fragment, null,
                !coordinator ? h('div', { className: 'gcq-member-empty gcq-member-warn' }, t('coordinatorOnly')) : null,
                members.map(renderMemberRow))),
          members.length > 0 ? h('div', { className: 'gcq-member-foot' },
            h('button', { type: 'button', className: 'gc-btn', onClick: openPullDialog, title: t('addMember') }, h(Icon, { name: 'plus', size: 12 }), t('addMember')),
            h('button', { type: 'button', className: 'gc-btn', onClick: openCreateMember, title: t('newMember') }, h(Icon, { name: 'plus', size: 12 }), t('newMember'))) : null)
      }

      function renderChatPane() {
        return h('div', { className: 'gcq-chat-pane' },
          h('div', { className: 'gcq-chat-scroll', ref: el => { if (el) { const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160; if (nearBottom || chatMessages.length <= 1) el.scrollTop = el.scrollHeight } } }, renderChatStream()),
          members.length > 0 ? renderComposer() : null)
      }

      // ---------- task drawer: separate surface, toggled by the single Tasks button in the chat header ----------
      function renderPendingCard(task) {
        const body = task.brief ?? task.briefPreview ?? ''
        return h('div', { key: task.id, className: 'gc-card gcq-pending-card' },
          h('div', { className: 'gc-card-title' }, `#${task.id} ${task.title}`),
          h('div', { className: 'gc-card-meta' }, h('span', null, `${task.publisher} → ${task.assignee}`), h('span', { className: 'gcq-chip gcq-chip-warn' }, stateLabel(t, task.state))),
          body ? h('div', { className: 'gc-card-brief' }, body) : null,
          h('div', { className: 'gc-card-hint' }, t('confirmHint')),
          h('div', { className: 'gc-card-actions' },
            h('button', { type: 'button', className: 'gc-btn gc-btn-primary gc-btn-sm', disabled: busy === 'confirm:' + task.id, onClick: () => void confirmTask(task.id, true) }, t('confirmPublish')),
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', disabled: busy === 'confirm:' + task.id, onClick: () => void confirmTask(task.id, false) }, t('cancelDraft')),
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', onClick: () => void loadTaskDetail(task.id) }, t('viewDetail'))))
      }

      function renderTaskFilters() {
        const filtered = taskState.length > 0 || taskMine
        return h('div', { className: 'gc-task-tools' },
          h('select', { className: 'gc-select', 'aria-label': t('stateCol'), value: taskState, onChange: event => { setSelectedTask(null); setTaskState(event.target.value); setTaskOffset(0) } },
            h('option', { value: '' }, t('stateAll')),
            ['awaiting_confirm', 'open', 'in_progress', 'submitted', 'returned', 'done', 'cancelled'].map(state => h('option', { key: state, value: state }, stateLabel(t, state)))),
          h('label', { className: 'gc-link', style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' } },
            h('input', { type: 'checkbox', checked: taskMine, onChange: event => { setSelectedTask(null); setTaskMine(event.target.checked); setTaskOffset(0) } }), t('stateFilterMine')),
          filtered ? h('button', { type: 'button', className: 'gc-tab', title: t('taskFilterReset'), onClick: () => { setSelectedTask(null); setTaskState(''); setTaskMine(false); setTaskOffset(0) } }, t('stateFilterAll')) : null,
          h('span', { style: { flex: '1 1 auto' } }),
          h('button', { type: 'button', className: 'gc-icon-btn', title: t('refresh'), 'aria-label': t('refresh'), onClick: () => { setTick(x => x + 1); void loadTasks(selectedId, taskLimit, taskOffset, taskState, taskMine) } }, h(Icon, { name: 'refresh', size: 13 })))
      }

      function renderTaskSidebar() {
        return h('aside', { className: 'gcq-task-side', 'aria-label': t('tasks') },
          h('div', { className: 'gcq-task-side-scroll' },
            pendingTasks.length > 0 ? h('section', { 'aria-label': t('pendingConfirm') },
              h('div', { className: 'gcq-pending-title' }, h('span', { className: 'gcq-pending-dot' }), `${t('pendingConfirm')} · ${pendingTasks.length}`),
              pendingTasks.map(renderPendingCard)) : null,
            h('div', { className: 'gcq-task-sec-head' },
              h('span', { className: 'gcq-task-sec-title' }, t('taskListTitle')),
              h('span', { className: 'gc-count' }, t('tasksCount').replace('{n}', String(tasks.total)))),
            renderTaskFilters(),
            h('div', { className: 'gcq-task-rows', role: 'list', 'aria-label': t('tasks') },
              tasks.items.length === 0
                ? h('div', { className: 'gc-empty', style: { padding: '24px 8px', textAlign: 'center' } }, t('noTasks'))
                : tasks.items.map(task => h('button', {
                    key: task.id, type: 'button', className: 'gc-task-row', role: 'listitem',
                    'aria-current': selectedTask?.id === task.id,
                    onClick: () => { setSelectedTask(null); void loadTaskDetail(task.id) },
                  },
                    h('span', { className: 'gc-task-id' }, `#${task.id}`),
                    h('span', { className: 'gc-task-main' },
                      h('span', { className: 'gc-task-title', title: task.title }, task.title),
                      h('span', { className: 'gcq-task-row-meta' },
                        h('span', { className: 'gc-task-owner' }, `${task.publisher} → ${task.assignee} · ${formatTime(task.updatedAt)}`),
                        h('span', { className: `gc-tag ${STATE_TONE[task.state] ?? ''}` }, stateLabel(t, task.state))
                      ) // closes row meta
                    ) // closes task main
                  ) // closes task button
                ) // closes tasks.map
            ) // closes task rows
          ), // closes task side scroll
          tasks.total > taskLimit ? h('div', { className: 'gc-pager gcq-task-pager' },
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', disabled: taskOffset <= 0, onClick: () => setTaskOffset(Math.max(0, taskOffset - taskLimit)) }, t('pagePrev')),
            h('span', null, t('pageInfo').replace('{page}', String(currentPage)).replace('{pages}', String(totalPages))),
            h('button', { type: 'button', className: 'gc-btn gc-btn-sm', disabled: taskOffset + taskLimit >= tasks.total, onClick: () => setTaskOffset(taskOffset + taskLimit) }, t('pageNext'))) : null)
      }

      function renderTaskDetailPane() {
        if (!selectedTask) {
          const noTasksYet = (detail?.tasks?.total ?? tasks.total) === 0
          return h('div', { className: 'gcq-task-empty' },
            h('div', { className: 'gcq-chat-empty-ico' }, h(Icon, { name: noTasksYet ? 'tasks' : 'group', size: 28 })),
            h('div', { className: 'gcq-chat-empty-title' }, t(noTasksYet ? 'taskEmptyTitle' : 'taskSelectHint')),
            h('div', { className: 'gcq-chat-empty-hint' }, t(noTasksYet ? 'taskEmptyHint' : 'taskCenterHint')))
        }
        const task = selectedTask
        const active = task.state !== 'done' && task.state !== 'cancelled'
        return h('div', { className: 'gc-detail' },
          h('div', { className: 'gc-detail-scroll' },
            h('div', { className: 'gc-detail-title' }, `#${task.id} ${task.title}`),
            h('div', { className: 'gc-card-meta', style: { marginTop: '4px' } },
              h('span', { className: `gc-tag ${STATE_TONE[task.state] ?? ''}` }, stateLabel(t, task.state)),
              h('span', null, `${task.publisher} → ${task.assignee}`),
              task.round > 0 ? h('span', null, `R${task.round}`) : null,
              h('span', null, formatTime(task.updatedAt))),
            h('div', { className: 'gc-label', style: { marginTop: '10px' } }, t('brief')),
            h('div', { className: 'gc-detail-brief' }, task.brief),
            h('div', { className: 'gc-label', style: { marginTop: '10px' } }, `${t('entries')} · ${entryPages.items.length}`),
            entryPages.hasMore ? h('div', { className: 'gc-load-more' }, h('button', { type: 'button', className: 'gc-btn gc-btn-sm', onClick: () => void loadEarlier() }, t('loadMoreEntries'))) : null,
            entryPages.items.length === 0 ? h('div', { className: 'gc-empty', style: { padding: '8px 0' } }, t('noEntries')) : entryPages.items.map(entry => h('div', { key: entry.id, className: 'gc-entry' },
              h('div', { className: 'gc-entry-head' }, h('span', { className: 'gc-entry-id' }, `#${entry.id}`), h('span', { className: 'gc-entry-author' }, entry.author), h('span', { className: 'gc-tag' }, kindLabel(t, entry.kind)), h('span', { className: 'gc-msg-time' }, formatTime(entry.at))),
              h('div', { className: 'gc-entry-body' }, entry.body)))),
          task.canReview ? h('div', { className: 'gc-detail-foot' },
            h('label', { className: 'gc-label' }, t('reviewNote')),
            h('textarea', { className: 'gc-textarea-input', style: { minHeight: '54px' }, rows: 2, value: reviewNote, placeholder: t('reviewNotePlaceholder'), 'aria-label': t('reviewNote'), onChange: event => setReviewNote(event.target.value) }),
            h('div', { className: 'gc-card-actions', style: { marginTop: '0' } },
              h('button', { type: 'button', className: 'gc-btn gc-btn-primary', disabled: busy === 'review', onClick: () => void submitReview('accepted') }, t('reviewAccept')),
              h('button', { type: 'button', className: 'gc-btn gc-btn-danger', disabled: busy === 'review', onClick: () => void submitReview('rejected') }, t('reviewReject')))) : task.state === 'submitted' ? h('div', { className: 'gc-card-hint', style: { padding: '8px 20px' } }, t('readOnlyReview')) : null,
          active ? h('div', { className: 'gc-detail-foot' },
            h('div', { style: { display: 'flex', gap: '6px', alignItems: 'flex-end' } },
              h('textarea', { className: 'gc-textarea', rows: 1, value: commentText, placeholder: t('commentPlaceholder'), 'aria-label': t('commentPlaceholder'), onChange: event => setCommentText(event.target.value) }),
              h('button', { type: 'button', className: 'gc-btn', disabled: busy === 'comment' || commentText.trim().length === 0, onClick: () => void submitComment() }, t('addComment'))),
            h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', className: 'gc-btn gc-btn-sm gc-btn-danger', disabled: busy === 'cancel:' + task.id, onClick: () => void cancelTask(task.id, true) }, t('cancelActiveTask')))) : null)
      }

      function renderTaskDrawer() {
        if (!taskOpen) return null
        return h('section', { className: 'gcq-task-drawer', role: 'dialog', 'aria-modal': 'false', 'aria-label': t('taskCenter') },
          h('div', { className: 'gcq-task-headbar' },
            h('div', { className: 'gcq-task-title' }, h(Icon, { name: 'tasks', size: 17 }), h('span', null, t('taskCenter')), h('span', { className: 'gcq-task-total' }, String(tasks.total))),
            h('span', { className: 'gcq-task-esc-hint' }, t('tasksOpenHint'))),
          h('div', { className: 'gcq-task-layout' },
            renderTaskSidebar(),
            h('section', { className: 'gcq-task-detail', 'aria-label': t('taskDetail') }, renderTaskDetailPane())))
      }

      function renderStage() {
        if (groups === null) return h('div', { className: 'gcq-stage-center' }, fatal ? `${t('errorLoad')}: ${fatal}` : t('loading'))
        if (groups.length === 0) {
          return h('div', { className: 'gcq-stage-center gcq-welcome' },
            h('div', { className: 'gcq-welcome-ico' }, h(Icon, { name: 'group', size: 36 })),
            h('div', { className: 'gcq-stage-center-title' }, t('emptyTitle')),
            h('div', null, t('emptyHint')),
            h('button', { type: 'button', className: 'gc-btn gc-btn-primary', onClick: openCreateGroup }, h(Icon, { name: 'plus', size: 13 }), t('newGroup')))
        }
        if (fatal && !detail) return h('div', { className: 'gcq-stage-center' }, h('div', { className: 'gcq-stage-center-title gc-error' }, t('errorLoad')), h('div', null, fatal), h('button', { type: 'button', className: 'gc-btn', onClick: () => void loadGroups() }, t('retry')))
        if (!group || !detail) return h('div', { className: 'gcq-stage-center' }, t('loading'))
        return h(React.Fragment, null,
          h('div', { className: 'gcq-stage-grid' },
            renderChatHeader(),
            h('div', { className: 'gcq-stage-body' },
              fatal ? h('div', { className: 'gc-notice gc-error', role: 'alert', style: { position: 'absolute', top: '4px', left: '20px', right: '20px', zIndex: 40 } }, fatal) : null,
              renderChatPane(),
              renderTaskDrawer()),
            renderMemberRail()))
      }

      return h('div', { className: 'gcq-root' },
        h('style', null, CSS),
        h('aside', { className: 'gcq-rail', 'aria-label': t('groups') },
          h('div', { className: 'gcq-rail-head' },
            h('div', { className: 'gcq-rail-title' }, h(Icon, { name: 'group', size: 18 }), h('span', null, t('railTitle'))),
            h('div', { className: 'gcq-rail-actions' },
              h('button', { type: 'button', className: 'gc-icon-btn gcq-bell', title: t('notifications'), 'aria-label': `${t('notifications')}${notices.length > 0 ? ' · ' + notices.length : ''}`, onClick: () => { setDialog({ type: 'notices', items: notices }); setNotices([]) } },
                h(Icon, { name: 'bell', size: 16 }),
                notices.length > 0 ? h('span', { className: 'gcq-bell-count' }, notices.length > 99 ? '99+' : String(notices.length)) : null),
              h('button', { type: 'button', className: 'gc-icon-btn', title: t('newGroup'), 'aria-label': t('newGroup'), onClick: openCreateGroup }, h(Icon, { name: 'plus', size: 16 })))),
          h('div', { className: 'gcq-conv-list', role: 'navigation', 'aria-label': t('groups') }, renderConversationList())),
        h('main', { className: 'gcq-stage' }, renderStage()),
        dialogView(),
        toasts.length > 0 ? h('div', { className: 'gc-toasts', role: 'status', 'aria-live': 'polite' }, toasts.map(item => h('div', { key: item.id, className: `gc-toast gc-toast-${item.tone}` }, item.text))) : null,
        memberMenu !== null ? h('div', { className: 'gcq-member-menu', role: 'menu', style: { left: `${memberMenu.left}px`, top: `${memberMenu.top}px` }, onContextMenu: event => event.preventDefault() },
          h('button', { type: 'button', role: 'menuitem', className: 'gcq-member-menu-item', onClick: () => { insertMention(memberMenu.name); setMemberMenu(null) } }, t('mentionAction'))) : null)
    }

    function PanelIcon(props) {
      return h('svg', { width: props.size ?? 18, height: props.size ?? 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h4l1.6 1.7h7.4A1.5 1.5 0 0 1 20 8.2v9.3a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z' }),
        h('circle', { cx: 9.2, cy: 11.5, r: 1.3 }), h('circle', { cx: 14.8, cy: 11.5, r: 1.3 }), h('path', { d: 'M7 16.4c.6-1.1 1.5-1.6 2.7-1.6M17 16.4c-.6-1.1-1.5-1.6-2.7-1.6' }))
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dictionaries))
        const t = ctx.locale.bind(NS)
        const host = { t, pickDirectory: () => ctx.uiWorkspace.pickDirectory() }
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS, inject: () => ({ host }) }, Page))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 30, locale: NS, label: () => t('panel') }, PanelIcon))
      },
    }
  },
})
