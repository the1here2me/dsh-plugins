/**
 * Global rules and hooks — browser half.
 *
 * Contributes one Settings page. It talks only to this bundle's authenticated
 * Host route with same-origin fetch and uses React from the browser module
 * table. No Harness Client package is imported.
 */
window.__ModuleLoader__.load({
  id: 'dsh-global-rules-hooks',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    const NS = 'globalRulesHooks'
    const API = '/__dsh-global-rules'
    const HOOK_DEFS = [
      { id: 'system-prompt/assemble', label: 'hooks.systemLabel' },
      { id: 'agent/pre-step', label: 'hooks.preStepLabel' },
      { id: 'tools/post-execute', label: 'hooks.postToolLabel' },
    ]

    const zh = {
      nav: '规则配置',
      'page.title': '规则配置',
      'info.label': '功能说明',
      'info.title': '功能说明',
      'info.intro': 'DSH 没有名为 UserPromptSubmit 的钩子，它是 Claude Code 的名称。DSH 通过 Cordis 生命周期事件扩展；这里列出本插件已适配、能携带规则文本的钩子：',
      'info.system': 'system-prompt/assemble：系统提示组装时，把选定 MD 作为额外上下文加入系统提示。',
      'info.preStep': 'agent/pre-step：模型步骤开始前，仅在本步包含用户直接输入时，把选定 MD 附在该条用户消息之后（原全局规则注入方式）。',
      'info.postTool': 'tools/post-execute：工具执行结束后，把选定 MD 作为额外上下文附给后续模型步骤。',
      'info.library': '规则库文件夹只用于列出和编辑 Markdown 文件，不会整库启用。每个钩子单独选择具体 MD；“不启用”表示该钩子不注入。修改在下一次触发时生效。',
      'hooks.title': '钩子',
      'hooks.none': '不启用',
      'hooks.choose': '选择规则文件',
      'picker.title': '选择规则文件',
      'picker.subtitle': '单选一个 MD 文件，确认后仅应用于当前钩子。',
      'picker.root': '规则库',
      'picker.confirm': '确认',
      'hooks.missing': '文件不存在',
      'hooks.systemLabel': '系统提示组装',
      'hooks.preStepLabel': '模型步骤开始前',
      'hooks.postToolLabel': '工具执行后',
      'rules.chooseFolder': '选择文件夹',
      'page.subtitle': '这里管理会话级 AGENTS.md、每条用户消息的规则注入，以及规则库文件。注入范围见下方概览。',
      'overview.kicker': '每条用户消息实际注入的内容',
      'overview.only': '只发送 1 个文件',
      'overview.flow.user': '你的消息',
      'overview.flow.rules': '全局规则.md 全文',
      'overview.flow.model': '模型',
      'overview.detailsPrefix': '其余 ',
      'overview.detailsSuffix': ' 个关联详细规则（service-rule）不自动注入、不预读、不占常驻 token；只有全局规则里的触发索引命中时，模型才按需读取对应文件。',
      'overview.missing': '当前缺少 全局规则.md；开启注入也不会发送任何内容。',
      'overview.off': '消息注入当前已关闭；不会自动发送任何规则。',
      'tag.injected': '每轮注入',
      'tag.notInjected': '不自动注入',
      'tag.onDemand': '关联详情 · 不自动注入',
      loading: '正在读取全局规则配置…',
      'error.load': '读取全局规则配置失败',
      'error.retry': '重试',
      'agents.title': '全局 AGENTS.md',
      'agents.desc': 'DSH 原生的会话级全局指令（$DSH_HOME/AGENTS.md），与上面的「每条消息注入全局规则」相互独立。开启时若文件不存在会新建空白 AGENTS.md，存在则保留；关闭时会直接删除它，不保留备份，重新开启也不会恢复旧内容。',
      'agents.enabledHint': '已开启：DSH 会在会话请求中加载该文件（默认标准/工具预设）；文件不存在时自动新建空白文件。',
      'agents.disabledHint': '已关闭：全局 AGENTS.md 已删除且不留备份；重新开启会新建空白文件，不会恢复旧内容。',
      'agents.empty': '尚未创建 AGENTS.md。点击“查看 / 编辑”即可编写。',
      'agents.missing': '当前没有 AGENTS.md 文件。',
      'agents.edit': '查看 / 编辑 AGENTS.md',
      'agents.unavailable': '只在默认标准/工具预设中由 dsh-agent-instructions 加载；聊天预设不加载。',
      'path.label': '路径',
      'status.enabled': '已开启',
      'status.disabled': '已关闭',
      'rules.title': '钩子',
      'rules.desc': '开启后，每次发送用户消息时只读取 全局规则.md 这一个文件，把全文附在本轮消息之后。service-rule 里的详细规则不会随消息发送。',
      'rules.hint': '下一条用户消息生效，无需重启。',
      'rules.rootLabel': '规则库文件夹',
      'rules.saveRoot': '保存路径',
      'rules.refresh': '刷新',
      'rules.missingRoot': '规则库文件夹不存在或不是文件夹。',
      'rules.missingFile': '规则库根目录下没有 全局规则.md，当前不会注入任何内容。',
      'rules.injectedNow': '已开启：每条用户消息只注入 全局规则.md 这一个文件；详细规则按需读取。',
      'rules.notInjected': '已关闭：当前不会自动注入全局规则。',
      'library.title': '规则库',
      'library.subtitle': '列在这里不代表会注入：只有标着「每轮注入」的 全局规则.md 会发送；其余都是关联详情，不自动注入。',
      'library.empty': '该文件夹无子目录或规则文件',
      'library.folderEmpty': '此文件夹暂无 Markdown 规则',
      'library.rootFiles': '规则库根目录',
      'editor.edit': '编辑',
      'editor.save': '保存',
      'editor.saving': '保存中…',
      'editor.cancel': '取消',
      'editor.close': '关闭',
      'editor.empty': '（空文件）',
      'editor.dirty': '有未保存的修改',
      'confirm.discard': '当前文件有未保存的修改，确定放弃这些修改吗？',
      'confirm.agentsDisable': '关闭会立即删除全局 AGENTS.md，且不保留备份、不会恢复旧内容。确定关闭吗？',
      'confirm.agentsEnable': '开启时若全局 AGENTS.md 不存在，会新建一个空白文件；旧内容不会恢复。确定开启吗？',
      'conflict.reload': '重新加载磁盘内容',
      'conflict.overwrite': '强制覆盖',
      'notice.reloaded': '已重新加载磁盘上的最新内容，本地草稿已放弃。',
      'notice.ruleSaved': '规则已保存，下一条用户消息生效。',
      'notice.agentsSaved': 'AGENTS.md 已保存。',
      'notice.configUnavailable': '已保存到磁盘，但配置保存结果未能确认，请刷新检查开关状态。',
      'misc.saving': '正在保存…',
      'misc.refreshing': '刷新中…',
      'misc.close': '关闭提示',
      'misc.size': '大小',
      'misc.updated': '修改时间',
    }

    const en = {
      nav: 'Rule configuration',
      'page.title': 'Rule configuration',
      'info.label': 'About this page',
      'info.title': 'About',
      'info.intro': 'DSH has no hook named UserPromptSubmit; that is a Claude Code name. DSH extends through Cordis lifecycle events. These are the real DSH hooks this plugin supports for carrying rule text:',
      'info.system': 'system-prompt/assemble: adds the selected MD as extra context while the system prompt is assembled.',
      'info.preStep': 'agent/pre-step: before a model step, attaches the selected MD after the direct user message in that step (the original global-rule injection).',
      'info.postTool': 'tools/post-execute: after a tool finishes, carries the selected MD as additional context into the following model step.',
      'info.library': 'The rule-library folder only lists and edits Markdown files; it never enables the whole library. Each hook independently chooses one MD; “Off” disables that hook. Changes apply on its next trigger.',
      'hooks.title': 'Hooks',
      'hooks.none': 'Off',
      'hooks.choose': 'Choose rule file',
      'picker.title': 'Choose rule file',
      'picker.subtitle': 'Select one MD file; it is applied only to this hook after confirmation.',
      'picker.root': 'Rule library',
      'picker.confirm': 'Confirm',
      'hooks.missing': 'file missing',
      'hooks.systemLabel': 'System prompt assembly',
      'hooks.preStepLabel': 'Before a model step',
      'hooks.postToolLabel': 'After tool execution',
      'rules.chooseFolder': 'Choose folder',
      'rules.title': 'Hooks',
      'library.title': 'Rule library',
      'page.subtitle': 'Manage the session-level AGENTS.md, per-message rule injection, and rule library files. The injection scope is summarized below.',
      'overview.kicker': 'Actually injected for every user message',
      'overview.only': 'Only one file is sent',
      'overview.flow.user': 'Your message',
      'overview.flow.rules': 'Full text of 全局规则.md',
      'overview.flow.model': 'Model',
      'overview.detailsPrefix': 'The other ',
      'overview.detailsSuffix': ' linked detailed rules under service-rule are not injected, preloaded, or kept as resident tokens; the model reads a file on demand only when a trigger in the global rules matches.',
      'overview.missing': '全局规则.md is missing; even with injection on, nothing will be sent.',
      'overview.off': 'Per-message injection is off; no rules are sent automatically.',
      'tag.injected': 'Injected every message',
      'tag.notInjected': 'Not injected',
      'tag.onDemand': 'Linked detail · not injected',
      loading: 'Loading global rules settings…',
      'error.load': 'Failed to load global rules settings',
      'error.retry': 'Retry',
      'agents.title': 'Global AGENTS.md',
      'agents.desc': 'The native DSH session-level instructions ($DSH_HOME/AGENTS.md), independent of per-message global rules above. Turning it on creates an empty AGENTS.md if none exists and keeps an existing one; turning it off deletes the file without a backup, so turning it back on cannot restore old content.',
      'agents.enabledHint': 'On: DSH loads this file for sessions (default standard/tool presets); an empty file is created automatically when missing.',
      'agents.disabledHint': 'Off: the global AGENTS.md was deleted with no backup. Turning it on again creates a new empty file and never restores old content.',
      'agents.empty': 'AGENTS.md has not been created yet. Choose “View / edit AGENTS.md” to write it.',
      'agents.missing': 'There is currently no AGENTS.md file.',
      'agents.edit': 'View / edit AGENTS.md',
      'agents.unavailable': 'Loaded by dsh-agent-instructions in the default standard/tool presets only; the chat preset does not load it.',
      'path.label': 'Path',
      'status.enabled': 'On',
      'status.disabled': 'Off',
      'rules.title': 'Hooks',
      'rules.desc': 'When on, each user message reads only one file, 全局规则.md, and attaches its full text after that message. Detailed rules under service-rule are not sent with the message.',
      'rules.hint': 'Takes effect on the next user message; no restart needed.',
      'rules.rootLabel': 'Rule library folder',
      'rules.saveRoot': 'Save path',
      'rules.refresh': 'Refresh',
      'rules.missingRoot': 'The rule library folder does not exist or is not a directory.',
      'rules.missingFile': 'There is no 全局规则.md under the rule library root, so nothing is injected.',
      'rules.injectedNow': 'On: each user message injects only 全局规则.md; detailed rules are read on demand.',
      'rules.notInjected': 'Off: global rules are not injected automatically.',
      'library.title': 'Rule library',
      'library.subtitle': 'Listed here does not mean injected: only 全局规则.md, marked “Injected every message”, is sent. Everything else is linked detail and is not injected automatically.',
      'library.empty': 'This folder has no subdirectories or rule files',
      'library.folderEmpty': 'This folder has no Markdown rules yet',
      'library.rootFiles': 'Rule library root',
      'editor.edit': 'Edit',
      'editor.save': 'Save',
      'editor.saving': 'Saving…',
      'editor.cancel': 'Cancel',
      'editor.close': 'Close',
      'editor.empty': '(empty file)',
      'editor.dirty': 'Unsaved changes',
      'confirm.discard': 'This file has unsaved changes. Discard them?',
      'confirm.agentsDisable': 'Turning this off immediately deletes the global AGENTS.md without a backup; old content cannot be restored. Turn it off?',
      'confirm.agentsEnable': 'If the global AGENTS.md is missing, turning this on creates a new empty file; old content is not restored. Turn it on?',
      'conflict.reload': 'Reload from disk',
      'conflict.overwrite': 'Overwrite anyway',
      'notice.reloaded': 'Reloaded the latest content from disk; the local draft was discarded.',
      'notice.ruleSaved': 'Rule saved; it applies to the next user message.',
      'notice.agentsSaved': 'AGENTS.md saved.',
      'notice.configUnavailable': 'Saved on disk, but the configuration outcome could not be confirmed. Refresh to check the switch.',
      'misc.saving': 'Saving…',
      'misc.refreshing': 'Refreshing…',
      'misc.close': 'Dismiss notice',
      'misc.size': 'Size',
      'misc.updated': 'Modified',
    }

    const dictionaries = { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }

    const CSS = `
.grh-page{display:flex;flex-direction:column;gap:24px;width:100%;max-width:840px;min-width:0;padding:8px 0;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}
.grh-page *{box-sizing:border-box}
.grh-title{margin:0;font-size:18px;line-height:28px;font-weight:500;color:var(--dsw-alias-label-primary)}
.grh-subtitle{margin:6px 0 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.grh-overview{display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px 16px;border:1px solid var(--dsw-alias-brand-primary);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.grh-overview-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.grh-overview-kicker{font-size:12px;line-height:19px;font-weight:600;color:var(--dsw-alias-brand-primary)}
.grh-overview-flow{display:flex;align-items:center;gap:6px 8px;flex-wrap:wrap;min-width:0;font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.grh-overview-node{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:6px;border:0.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);white-space:nowrap}
.grh-overview-node-main{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600}
.grh-overview-arrow{color:var(--dsw-alias-brand-primary);font-weight:600}
.grh-overview-note{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);word-break:break-word}
.grh-overview-warn{color:var(--dsw-alias-state-warn-primary)}
.grh-tag{display:inline-flex;align-items:center;flex-shrink:0;padding:1px 7px;border-radius:999px;border:0.5px solid var(--dsw-alias-border-l2);font-size:11px;line-height:17px;font-weight:400;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.grh-tag-inject{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);font-weight:600}
.grh-card{min-width:0;padding:0 16px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.grh-row{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:14px 0}
.grh-row-main{min-width:0;flex:1}
.grh-card-title{margin:0;font-size:14px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary)}
.grh-desc{margin:4px 0 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);word-break:break-word}
.grh-hint{margin:3px 0 0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);word-break:break-word}
.grh-card-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;padding:14px 0 10px}
.grh-card-head .grh-hint{margin:0}
.grh-section{padding:12px 0 14px;border-top:0.5px solid var(--dsw-alias-border-l1);display:flex;flex-direction:column;gap:10px;min-width:0}
.grh-meta{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);min-width:0}
.grh-meta code,.grh-path{font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:12px;overflow-wrap:anywhere;word-break:break-all;color:var(--dsw-alias-label-primary)}
.grh-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:999px;border:0.5px solid var(--dsw-alias-border-l2);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.grh-badge-on{color:var(--dsw-alias-state-success-primary)}
.grh-badge-off{color:var(--dsw-alias-label-secondary)}
.grh-badge-warn{color:var(--dsw-alias-state-warn-primary)}
.grh-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.grh-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:28px;padding:3px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:20px;cursor:pointer;white-space:nowrap}
.grh-btn:hover:not(:disabled){opacity:0.82}
.grh-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.grh-btn:disabled{opacity:0.5;cursor:default}
.grh-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.grh-btn-ghost{border-color:transparent;background:transparent}
.grh-btn-ghost:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);opacity:1}
.grh-btn-icon{padding:3px 6px;min-height:26px}
.grh-link{display:flex;align-items:center;gap:6px;width:100%;min-width:0;padding:5px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:20px;text-align:left;cursor:pointer}
.grh-link:hover{background:var(--dsw-alias-bg-layer-2)}
.grh-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.grh-link-active{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary);font-weight:600}
.grh-link-name{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grh-link-size{font-size:11px;color:var(--dsw-alias-label-secondary);flex-shrink:0}
.grh-icon{flex-shrink:0;display:inline-block}
.grh-switch{position:relative;flex-shrink:0;display:inline-flex;align-items:center;width:36px;height:20px;padding:2px;margin-top:1px;border:0;border-radius:999px;background:var(--dsw-alias-border-l2);cursor:pointer;transition:background 120ms ease;vertical-align:middle}
.grh-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.grh-switch:disabled{opacity:0.5;cursor:default}
.grh-switch-on{background:var(--dsw-alias-brand-primary)}
.grh-switch-knob{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-bg-base);transform:translateX(0);transition:transform 120ms ease}
.grh-switch-on .grh-switch-knob{transform:translateX(16px)}
.grh-path-row{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap}
.grh-input{min-width:180px;flex:1;height:30px;padding:4px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:12px;line-height:20px}
.grh-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;border-color:var(--dsw-alias-brand-primary)}
.grh-tree{display:flex;flex-direction:column;gap:2px;padding:6px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);min-width:0}
.grh-folder-head{display:flex;align-items:center;gap:6px;width:100%;min-width:0;padding:5px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:20px;font-weight:600;text-align:left;cursor:pointer}
.grh-folder-head:hover{background:var(--dsw-alias-bg-layer-2)}
.grh-folder-head:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.grh-folder-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grh-folder-count{font-size:11px;font-weight:400;color:var(--dsw-alias-label-secondary);flex-shrink:0}
.grh-folder-files{display:flex;flex-direction:column;gap:1px;padding:1px 0 5px 18px}
.grh-empty{padding:8px;margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.grh-editor{margin:0 0 14px;padding:12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);min-width:0}
.grh-editor-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.grh-editor-id{min-width:0;flex:1}
.grh-editor-name{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);margin:0;overflow-wrap:anywhere}
.grh-editor-path{margin:2px 0 0;font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;word-break:break-all}
.grh-editor-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.grh-textarea{display:block;width:100%;min-height:300px;max-height:60vh;resize:vertical;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:12px;line-height:1.65;tab-size:2;white-space:pre;overflow:auto}
.grh-textarea:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;border-color:var(--dsw-alias-brand-primary)}
.grh-textarea[readonly]{opacity:0.72;cursor:progress}
.grh-pre{margin:0;padding:10px 12px;max-height:55vh;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:12px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2}
.grh-empty-file{color:var(--dsw-alias-label-secondary)}
.grh-editor:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.grh-editor-feedback{display:flex;flex-direction:column;gap:7px;margin:0 0 9px}
.grh-banners{position:sticky;top:6px;z-index:5;display:flex;flex-direction:column;gap:8px}
.grh-banners:empty{display:none}
.grh-banner{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:8px;border:0.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:19px;overflow-wrap:anywhere}
.grh-banner-error{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.grh-banner-ok{color:var(--dsw-alias-state-success-primary)}
.grh-banner-warn{color:var(--dsw-alias-state-warn-primary)}
.grh-banner-text{min-width:0;flex:1}
.grh-dirty{margin-left:6px;font-size:11px;line-height:17px;color:var(--dsw-alias-state-warn-primary);font-weight:400}
.grh-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media (max-width:520px){.grh-page{gap:20px}.grh-row{gap:10px}.grh-input{min-width:120px}.grh-textarea,.grh-pre{min-height:220px}}
.grh-page{--grh-focus-border:var(--dsw-static-deepseek-400);--grh-focus-ring:color-mix(in srgb,var(--dsw-static-deepseek-400) 22%,transparent);gap:18px}
body[data-ds-dark-theme] .grh-page{--grh-focus-border:color-mix(in srgb,var(--dsw-static-neutral-bluish-50) 55%,transparent);--grh-focus-ring:color-mix(in srgb,var(--dsw-static-neutral-bluish-50) 16%,transparent)}
.grh-header{display:flex;flex-direction:column;gap:10px}
.grh-title-row{display:flex;align-items:center;gap:8px}
.grh-info-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border-radius:50%;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.grh-info-btn:hover,.grh-info-open{border-color:var(--grh-focus-border);color:var(--dsw-alias-label-primary)}
.grh-help{display:flex;flex-direction:column;gap:5px;padding:11px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.grh-help-title{font-weight:600;color:var(--dsw-alias-label-primary)}
.grh-help p{margin:0}
.grh-help ul{margin:0;padding-left:18px}
.grh-help li{margin:0;padding:0}
.grh-help code{font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11px;color:var(--dsw-alias-label-primary)}
.grh-card-title-row{display:flex;align-items:center;gap:7px;min-width:0}
.grh-hooks-list{display:flex;flex-direction:column;padding-bottom:6px}
.grh-hook-row{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;flex-wrap:wrap;padding:11px 0;border-top:0.5px solid var(--dsw-alias-border-l1)}
.grh-hook-main{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.grh-hook-id{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:12px;line-height:20px}
.grh-hook-label{font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.grh-select{min-width:230px;max-width:100%;height:32px;padding:4px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:20px;cursor:pointer}
.grh-select:disabled{opacity:0.55;cursor:default}
.grh-library-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 0 8px}
.grh-library-path{display:flex;align-items:center;gap:6px;min-width:0;padding:0 0 10px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}
.grh-library-path code{font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11px;overflow-wrap:anywhere;word-break:break-all;color:var(--dsw-alias-label-secondary)}
.grh-input:focus,.grh-input:focus-visible,.grh-textarea:focus,.grh-textarea:focus-visible,.grh-select:focus,.grh-select:focus-visible{outline:none;border-color:var(--grh-focus-border);box-shadow:0 0 0 1px var(--grh-focus-ring)}
.grh-btn:focus-visible,.grh-link:focus-visible,.grh-folder-head:focus-visible,.grh-switch:focus-visible,.grh-info-btn:focus-visible,.grh-editor:focus-visible{outline:1px solid var(--grh-focus-border);outline-offset:1px}
.grh-input,.grh-textarea,.grh-select{transition:border-color 120ms ease,box-shadow 120ms ease}
@media (max-width:600px){.grh-hook-row{align-items:stretch;flex-direction:column}.grh-select{width:100%;min-width:0}}
.grh-picker-trigger{display:inline-flex;align-items:center;gap:6px;width:269px;max-width:100%;height:32px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:20px;text-align:left;cursor:pointer;transition:border-color 120ms ease,box-shadow 120ms ease}
.grh-picker-trigger:hover:not(:disabled){border-color:var(--grh-focus-border)}
.grh-picker-trigger:focus-visible{outline:none;border-color:var(--grh-focus-border);box-shadow:0 0 0 1px var(--grh-focus-ring)}
.grh-picker-trigger:disabled{opacity:0.55;cursor:default}
.grh-picker-trigger > .grh-icon:first-child{color:var(--dsw-alias-label-secondary)}
.grh-picker-trigger-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grh-picker-trigger-none{color:var(--dsw-alias-label-secondary)}
.grh-picker-trigger-missing{color:var(--dsw-alias-state-warn-primary)}
.grh-picker-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
body[data-ds-dark-theme] .grh-picker-backdrop{background:color-mix(in srgb,var(--dsw-alias-bg-base) 72%,transparent)}
.grh-picker{display:flex;flex-direction:column;width:min(500px,calc(100vw - 32px));max-height:min(680px,calc(100vh - 64px));min-height:0;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 16px 48px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);overflow:hidden}
.grh-picker-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 16px 10px;flex:none}
.grh-picker-title{margin:0;font-size:15px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary)}
.grh-picker-sub{margin:3px 0 0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.grh-picker-sub code{font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11px;color:var(--dsw-alias-label-primary)}
.grh-picker-body{flex:1 1 auto;min-height:0;overflow:auto;padding:0 16px 12px}
.grh-picker-tree{display:flex;flex-direction:column;gap:1px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);min-width:0}
.grh-picker-option{display:flex;align-items:center;gap:8px;min-width:0;min-height:32px;padding:4px 8px;border-radius:6px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;cursor:pointer;user-select:none}
.grh-picker-option:hover{background:var(--dsw-alias-bg-layer-2)}
.grh-picker-option-active{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-business-primary)}
.grh-picker-option input{flex:none;width:14px;height:14px;margin:0;accent-color:var(--dsw-alias-state-business-primary);cursor:pointer}
.grh-picker-option > .grh-icon{flex:none;color:var(--dsw-alias-label-secondary)}
.grh-picker-name{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grh-picker-size{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}
.grh-picker-folder{display:flex;align-items:center;gap:6px;width:100%;min-width:0;min-height:32px;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
.grh-picker-folder:hover{background:var(--dsw-alias-bg-layer-2)}
.grh-picker-folder:focus-visible{outline:1px solid var(--grh-focus-border);outline-offset:-1px}
.grh-picker-folder-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grh-picker-folder-count{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}
.grh-picker-children{display:flex;flex-direction:column;gap:1px;padding:1px 0 4px 22px}
.grh-picker-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex:none;padding:12px 16px 14px;border-top:0.5px solid var(--dsw-alias-border-l1)}
.grh-picker .grh-empty{padding:12px 8px}
`

    async function request(subpath, init) {
      const options = { credentials: 'same-origin', cache: 'no-store', ...(init ?? {}) }
      const headers = { Accept: 'application/json' }
      if (options.body !== undefined) headers['Content-Type'] = 'application/json'
      options.headers = { ...headers, ...(options.headers ?? {}) }
      let response
      try {
        response = await fetch(API + subpath, options)
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : String(error))
      }
      const text = await response.text()
      let data
      try {
        data = text.length > 0 ? JSON.parse(text) : {}
      } catch {
        throw new Error(`接口返回了非 JSON 响应（HTTP ${response.status}）`)
      }
      if (!response.ok || data?.ok === false) {
        const error = new Error(data?.error || `请求失败（HTTP ${response.status}）`)
        error.status = response.status
        error.code = data?.code
        throw error
      }
      return data
    }

    const api = {
      state: () => request('/state'),
      rule: rel => request('/rule?path=' + encodeURIComponent(rel)),
      saveRule: (rel, content, expectedVersion) => request('/rule', {
        method: 'POST',
        body: JSON.stringify(expectedVersion === undefined ? { path: rel, content } : { path: rel, content, expectedVersion }),
      }),
      agents: () => request('/agents'),
      saveAgents: (content, expectedVersion) => request('/agents', {
        method: 'POST',
        body: JSON.stringify(expectedVersion === undefined ? { content } : { content, expectedVersion }),
      }),
      settings: patch => request('/settings', { method: 'POST', body: JSON.stringify(patch) }),
    }

    function delay(ms) {
      return new Promise(resolve => setTimeout(resolve, ms))
    }

    async function stateWithRetry() {
      let lastError
      for (let attempt = 0; attempt < 24; attempt += 1) {
        try {
          return await api.state()
        } catch (error) {
          lastError = error
          await delay(attempt < 8 ? 120 : 250)
        }
      }
      throw lastError
    }

    function formatBytes(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return ''
      if (value < 1024) return `${value} B`
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
      return `${(value / (1024 * 1024)).toFixed(1)} MB`
    }

    function formatTime(value) {
      if (!value) return ''
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
    }

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function editorIsDirty(editor) {
      return editor !== null && editor.editing === true && editor.draft !== editor.content
    }

    function Icon(props) {
      const size = props.size ?? 15
      const base = {
        className: 'grh-icon', width: size, height: size, viewBox: '0 0 24 24',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }
      switch (props.name) {
        case 'file':
          return h('svg', base,
            h('path', { d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z' }),
            h('path', { d: 'M14 3v5h5' }),
            h('path', { d: 'M9 13h6M9 17h4' }))
        case 'folder':
          return h('svg', base,
            h('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }))
        case 'chevron-right':
          return h('svg', base, h('path', { d: 'M9 5l7 7-7 7' }))
        case 'chevron-down':
          return h('svg', base, h('path', { d: 'M5 9l7 7 7-7' }))
        case 'refresh':
          return h('svg', base,
            h('path', { d: 'M20 11a8 8 0 0 0-14.7-3.5L4 9' }),
            h('path', { d: 'M4 4v5h5' }),
            h('path', { d: 'M4 13a8 8 0 0 0 14.7 3.5L20 15' }),
            h('path', { d: 'M20 20v-5h-5' }))
        case 'edit':
          return h('svg', base,
            h('path', { d: 'M12 20h9' }),
            h('path', { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z' }))
        case 'save':
          return h('svg', base,
            h('path', { d: 'M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' }),
            h('path', { d: 'M7 3v6h9V3M7 21v-7h10v7' }))
        case 'close':
          return h('svg', base, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
        case 'alert':
          return h('svg', base,
            h('path', { d: 'M12 3l9 16H3z' }),
            h('path', { d: 'M12 9v5M12 17.5v.1' }))
        case 'info':
          return h('svg', base,
            h('circle', { cx: 12, cy: 12, r: 9 }),
            h('path', { d: 'M12 11v6M12 7.5v.1' }))
        case 'check':
          return h('svg', base, h('path', { d: 'M4 12.5l5 5L20 6.5' }))
        default:
          return null
      }
    }

    function Switch(props) {
      return h('button', {
        type: 'button',
        role: 'switch',
        className: 'grh-switch' + (props.checked ? ' grh-switch-on' : ''),
        'aria-checked': props.checked,
        'aria-label': props.label,
        disabled: !!props.disabled,
        onClick: () => { if (!props.disabled) props.onChange(!props.checked) },
      }, h('span', { className: 'grh-switch-knob', 'aria-hidden': true }))
    }

    function FileLink(props) {
      const file = props.file
      const active = props.active
      return h('button', {
        type: 'button',
        className: 'grh-link' + (active ? ' grh-link-active' : ''),
        title: file.rel,
        'aria-pressed': active,
        onClick: event => props.onOpen(file, event.currentTarget),
      },
      h(Icon, { name: 'file', size: 14 }),
      h('span', { className: 'grh-link-name' }, file.name),
      props.tag ? h('span', { className: 'grh-tag' + (props.tagTone === 'inject' ? ' grh-tag-inject' : '') }, props.tag) : null,
      h('span', { className: 'grh-link-size' }, formatBytes(file.size)))
    }

    function Page(props) {
      const t = props.t
      const host = props.host
      const [state, setState] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(null)
      const [actionError, setActionError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState('')
      const [editor, setEditor] = useState(null)
      const [infoOpen, setInfoOpen] = useState(false)
      const [hookPicker, setHookPicker] = useState(null)
      const [expanded, setExpanded] = useState({})
      const noticeTimer = useRef(null)
      const editorRef = useRef(null)
      const editorTriggerRef = useRef(null)
      const focusEditorRef = useRef(false)

      const flash = useCallback(text => {
        setNotice(text)
        if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
        noticeTimer.current = setTimeout(() => { setNotice(null); noticeTimer.current = null }, 4200)
      }, [])

      useEffect(() => () => {
        if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
      }, [])

      useEffect(() => {
        if (editor === null || !focusEditorRef.current) return undefined
        focusEditorRef.current = false
        const frame = requestAnimationFrame(() => {
          try {
            editorRef.current?.focus()
          } catch {
            // Focus is a progressive enhancement; the editor is already visible.
          }
        })
        return () => cancelAnimationFrame(frame)
      }, [editor])

      const refresh = useCallback(async (initial) => {
        if (initial) setLoading(true)
        try {
          const next = await api.state()
          setState(next)
          setEditor(prev => {
            if (prev === null || prev.kind !== 'rule') return prev
            const stillExists = next.library.rootMd.some(file => file.rel === prev.rel)
              || next.library.dirs.some(dir => dir.files.some(file => file.rel === prev.rel))
            return stillExists ? prev : null
          })
          setLoadError(null)
        } catch (error) {
          if (initial) setLoadError(messageOf(error))
          else setActionError(messageOf(error))
        } finally {
          if (initial) setLoading(false)
        }
      }, [])

      useEffect(() => { void refresh(true, true) }, [refresh])

      const confirmDiscard = useCallback(() => {
        return !editorIsDirty(editor) || window.confirm(t('confirm.discard'))
      }, [editor, t])

      const closeEditor = useCallback(() => {
        if (editor === null || editor.saving || !confirmDiscard()) return
        const trigger = editorTriggerRef.current
        setEditor(null)
        requestAnimationFrame(() => {
          try {
            trigger?.focus?.()
          } catch {
            // The trigger may have been removed by a state refresh.
          }
        })
      }, [confirmDiscard, editor])

      const cancelEditing = useCallback(() => {
        if (editor === null || editor.saving || !confirmDiscard()) return
        setEditor(prev => prev === null ? null : { ...prev, draft: prev.content, editing: false, error: null, notice: null, conflict: false })
        requestAnimationFrame(() => {
          try {
            editorRef.current?.focus()
          } catch {
            // Focus is optional.
          }
        })
      }, [confirmDiscard, editor])

      const applySettings = useCallback(async (patch, busyKey, silent = false) => {
        if (busy !== '' || editor?.saving === true) return false
        const wouldDiscardDirty = editorIsDirty(editor) && (
          (editor.kind === 'agents' && 'agentsEnabled' in patch)
          || (editor.kind === 'rule' && 'rulesRoot' in patch)
        )
        if (wouldDiscardDirty && !window.confirm(t('confirm.discard'))) return false
        setBusy(busyKey)
        setActionError(null)
        setNotice(null)
        let requestError = null
        try {
          await api.settings(patch)
        } catch (error) {
          requestError = error
        }
        try {
          const next = await stateWithRetry()
          const reflects = Object.keys(patch).every(key => {
            if (key === 'rulesRoot') {
              const left = String(next.rulesRoot).replace(/[\\/]+$/, '').toLowerCase()
              const right = String(patch[key]).replace(/[\\/]+$/, '').toLowerCase()
              return left === right
            }
            if (key === 'hooks') {
              return HOOK_DEFS.every(hook => (next.hooks?.[hook.id] ?? null) === (patch.hooks[hook.id] ?? null))
            }
            return next[key] === patch[key]
          })
          if (requestError !== null && !reflects) throw requestError
          setState(next)
          setLoadError(null)
          setEditor(prev => {
            if (prev === null) return prev
            if (prev.kind === 'agents' && 'agentsEnabled' in patch) return null
            if (prev.kind === 'rule' && 'rulesRoot' in patch) return null
            return prev
          })
          return true
        } catch (error) {
          setActionError(messageOf(error))
          return false
        } finally {
          setBusy('')
        }
      }, [busy, editor, flash, t])

      const openAgents = useCallback(async trigger => {
        if (editor?.saving === true || !confirmDiscard()) return
        setActionError(null)
        try {
          const data = await api.agents()
          editorTriggerRef.current = trigger ?? null
          focusEditorRef.current = true
          setEditor({
            kind: 'agents', rel: null, name: 'AGENTS.md', path: data.path,
            content: data.content, draft: data.content, version: data.version ?? null,
            editing: false, saving: false, error: null, notice: null, conflict: false,
          })
        } catch (error) {
          setActionError(messageOf(error))
        }
      }, [confirmDiscard, editor, t])

      const openRule = useCallback(async (file, trigger) => {
        if (editor?.saving === true || !confirmDiscard()) return
        setActionError(null)
        try {
          const data = await api.rule(file.rel)
          editorTriggerRef.current = trigger ?? null
          focusEditorRef.current = true
          setEditor({
            kind: 'rule', rel: data.rel, name: data.name, path: data.path,
            content: data.content, draft: data.content, version: data.version ?? null,
            editing: false, saving: false, error: null, notice: null, conflict: false,
          })
        } catch (error) {
          setActionError(messageOf(error))
        }
      }, [confirmDiscard, editor, t])

      const saveEditor = useCallback(async force => {
        if (editor === null || editor.saving) return
        setActionError(null)
        const sentDraft = editor.draft
        setEditor(prev => prev === null ? null : { ...prev, saving: true, error: null, notice: null, conflict: false })
        try {
          let result
          if (editor.kind === 'agents') {
            result = await api.saveAgents(sentDraft, force === true ? undefined : editor.version)
          } else {
            result = await api.saveRule(editor.rel, sentDraft, force === true ? undefined : editor.version)
          }
          const savedNotice = editor.kind === 'agents' ? t('notice.agentsSaved') : t('notice.ruleSaved')
          setEditor(prev => {
            if (prev === null) return prev
            // Text input is read-only while saving; this snapshot check keeps a
            // newer draft dirty rather than claiming it was saved if one exists.
            const newerDraft = prev.draft !== sentDraft
            return {
              ...prev, content: sentDraft, editing: newerDraft, saving: false,
              path: result.path ?? prev.path, version: result.version ?? prev.version,
              error: null, notice: newerDraft ? null : savedNotice, conflict: false,
            }
          })
          await refresh(false, false)
        } catch (error) {
          setEditor(prev => prev === null ? null : {
            ...prev, saving: false, error: messageOf(error), notice: null,
            conflict: error instanceof Error && error.code === 'conflict',
          })
        }
      }, [editor, refresh, t])

      const reloadEditor = useCallback(async () => {
        if (editor === null || editor.saving) return
        setActionError(null)
        setEditor(prev => prev === null ? null : { ...prev, saving: true, error: null, notice: null, conflict: false })
        try {
          const data = editor.kind === 'agents' ? await api.agents() : await api.rule(editor.rel)
          setEditor(prev => prev === null ? null : {
            ...prev, path: data.path, content: data.content, draft: data.content,
            version: data.version ?? null, editing: false, saving: false,
            error: null, notice: t('notice.reloaded'), conflict: false,
          })
        } catch (error) {
          setEditor(prev => prev === null ? null : { ...prev, saving: false, error: messageOf(error) })
        }
      }, [editor, t])

      const manualRefresh = useCallback(async () => {
        if (busy !== '' || editor?.saving === true) return
        setBusy('refresh')
        setActionError(null)
        try {
          await refresh(false, true)
        } finally {
          setBusy('')
        }
      }, [busy, editor, refresh])

      const chooseLibrary = useCallback(async () => {
        if (busy !== '' || editor?.saving === true || typeof host?.pickDirectory !== 'function') return
        setActionError(null)
        let chosen
        try {
          chosen = await host.pickDirectory()
        } catch (error) {
          setActionError(messageOf(error))
          return
        }
        if (typeof chosen !== 'string' || chosen.trim().length === 0) return
        const nextRoot = chosen.trim()
        const currentRoot = String(state?.rulesRoot ?? '').replace(/[\\/]+$/, '').toLowerCase()
        if (nextRoot.replace(/[\\/]+$/, '').toLowerCase() === currentRoot) return
        await applySettings({ rulesRoot: nextRoot }, 'root', true)
      }, [applySettings, busy, editor, host, state])

      if (loading) {
        return h('div', { className: 'grh-page' },
          h('style', null, CSS),
          h('h2', { className: 'grh-title' }, t('page.title')),
          h('p', { className: 'grh-subtitle', role: 'status' }, t('loading')))
      }

      if (loadError !== null || state === null) {
        return h('div', { className: 'grh-page' },
          h('style', null, CSS),
          h('h2', { className: 'grh-title' }, t('page.title')),
          h('div', { className: 'grh-banner grh-banner-error', role: 'alert' },
            h(Icon, { name: 'alert', size: 15 }),
            h('span', { className: 'grh-banner-text' }, `${t('error.load')}：${loadError ?? ''}`),
            h('button', { type: 'button', className: 'grh-btn', onClick: () => void refresh(true, true) }, t('error.retry'))))
      }

      const library = state.library
      const rulesReady = state.globalRules?.exists === true
      const hasAnyRules = library.rootMd.length > 0 || library.dirs.some(dir => dir.files.length > 0)
      const detailCount = library.dirs.reduce((sum, dir) => sum + dir.files.length, 0)
      const detailsNote = `${t('overview.detailsPrefix')}${detailCount}${t('overview.detailsSuffix')}`
      const injectionActive = state.rulesEnabled && rulesReady
      const overviewNote = injectionActive
        ? detailsNote
        : `${state.rulesEnabled ? t('overview.missing') : t('overview.off')} ${detailsNote}`
      const editorBusy = editor !== null && editor.saving === true
      const anyBusy = busy !== '' || editorBusy
      const ruleDirty = editorIsDirty(editor) && editor.kind === 'rule'
      const agentsDirty = editorIsDirty(editor) && editor.kind === 'agents'

      const banner = (kind, iconName, text) => h('div', { className: `grh-banner grh-banner-${kind}`, role: kind === 'error' ? 'alert' : 'status' },
        h(Icon, { name: iconName, size: 15 }),
        h('span', { className: 'grh-banner-text' }, text),
        h('button', { type: 'button', className: 'grh-btn grh-btn-ghost grh-btn-icon', 'aria-label': t('misc.close'), title: t('misc.close'), onClick: () => { if (kind === 'ok') setNotice(null); else setActionError(null) } }, h(Icon, { name: 'close', size: 13 })))

      let editorFeedback = null
      if (editor !== null && (editor.error !== null || editor.notice !== null)) {
        const parts = []
        if (editor.error !== null) {
          parts.push(h('div', { key: 'error', id: 'grh-editor-error', className: 'grh-banner grh-banner-error', role: 'alert' },
            h(Icon, { name: 'alert', size: 15 }),
            h('span', { className: 'grh-banner-text' }, editor.error)))
          if (editor.conflict) {
            parts.push(h('div', { key: 'conflict-actions', className: 'grh-actions' },
              h('button', { type: 'button', className: 'grh-btn', disabled: editor.saving, onClick: () => void reloadEditor() }, t('conflict.reload')),
              h('button', { type: 'button', className: 'grh-btn', disabled: editor.saving, onClick: () => void saveEditor(true) }, t('conflict.overwrite'))))
          }
        }
        if (editor.notice !== null) {
          parts.push(h('div', { key: 'notice', className: 'grh-banner grh-banner-ok', role: 'status' },
            h(Icon, { name: 'check', size: 15 }),
            h('span', { className: 'grh-banner-text' }, editor.notice)))
        }
        editorFeedback = h('div', { className: 'grh-editor-feedback' }, parts)
      }

      const editorBlock = editor === null ? null : h('div', { className: 'grh-editor', ref: editorRef, tabIndex: -1, role: 'region', 'aria-label': editor.name },
        h('div', { className: 'grh-editor-head' },
          h('div', { className: 'grh-editor-id' },
            h('p', { className: 'grh-editor-name' }, editor.name, (ruleDirty || agentsDirty) ? h('span', { className: 'grh-dirty' }, t('editor.dirty')) : null),
            h('p', { className: 'grh-editor-path' }, editor.path)),
          h('div', { className: 'grh-editor-tools' },
            editor.editing
              ? [
                  h('button', { key: 'save', type: 'button', className: 'grh-btn grh-btn-primary', disabled: editor.saving, onClick: () => void saveEditor(false) },
                    h(Icon, { name: 'save', size: 14 }), editor.saving ? t('editor.saving') : t('editor.save')),
                  h('button', { key: 'cancel', type: 'button', className: 'grh-btn', disabled: editor.saving, onClick: cancelEditing }, t('editor.cancel')),
                  h('button', { key: 'close', type: 'button', className: 'grh-btn grh-btn-icon', 'aria-label': t('editor.close'), title: t('editor.close'), disabled: editor.saving, onClick: closeEditor }, h(Icon, { name: 'close', size: 14 })),
                ]
              : [
                  h('button', { key: 'edit', type: 'button', className: 'grh-btn grh-btn-primary', disabled: anyBusy, onClick: () => setEditor(prev => prev === null ? null : { ...prev, editing: true, error: null, notice: null, conflict: false }) },
                    h(Icon, { name: 'edit', size: 14 }), t('editor.edit')),
                  h('button', { key: 'close', type: 'button', className: 'grh-btn grh-btn-ghost grh-btn-icon', 'aria-label': t('editor.close'), title: t('editor.close'), disabled: editor.saving, onClick: closeEditor }, h(Icon, { name: 'close', size: 14 })),
                ])),
        editorFeedback,
        editor.editing
          ? h('textarea', {
              className: 'grh-textarea',
              value: editor.draft,
              spellCheck: false,
              'aria-label': editor.name,
              readOnly: editor.saving,
              'aria-busy': editor.saving,
              'aria-invalid': editor.error !== null ? true : undefined,
              'aria-describedby': editor.error !== null ? 'grh-editor-error' : undefined,
              onChange: event => {
                const value = event.target.value
                setEditor(prev => prev === null ? null : { ...prev, draft: value })
              },
            })
          : h('pre', { className: 'grh-pre' }, editor.content.length > 0 ? editor.content : h('span', { className: 'grh-empty-file' }, t('editor.empty'))))

      const hookFiles = [...library.rootMd, ...library.dirs.flatMap(dir => dir.files)]
      const openHookPicker = hook => {
        if (anyBusy || editor?.saving === true) return
        const selected = state.hooks?.[hook.id] ?? null
        const valid = selected !== null && hookFiles.some(file => file.rel === selected)
        const folder = valid && selected.includes('/') ? selected.split('/')[0] : ''
        setActionError(null)
        setHookPicker({
          hookId: hook.id, label: t(hook.label), original: selected,
          candidate: valid ? selected : null, expanded: folder ? { [folder]: true } : {},
        })
      }
      const closeHookPicker = () => {
        if (busy !== '' || editor?.saving === true) return
        setActionError(null)
        setHookPicker(null)
      }
      const confirmHookPicker = async () => {
        if (hookPicker === null || anyBusy) return
        if (hookPicker.candidate === hookPicker.original) {
          setHookPicker(null)
          return
        }
        const ok = await applySettings({ hooks: { [hookPicker.hookId]: hookPicker.candidate } }, 'hook:' + hookPicker.hookId, true)
        if (ok) setHookPicker(null)
      }
      const pickerFile = file => {
        const checked = hookPicker !== null && hookPicker.candidate === file.rel
        return h('label', { key: file.rel, className: 'grh-picker-option' + (checked ? ' grh-picker-option-active' : ''), title: file.rel },
          h('input', {
            type: 'radio', name: 'grh-hook-rule', value: file.rel, checked, disabled: anyBusy,
            autoFocus: checked,
            onChange: () => setHookPicker(prev => prev === null ? null : { ...prev, candidate: file.rel }),
          }),
          h(Icon, { name: 'file', size: 14 }),
          h('span', { className: 'grh-picker-name' }, file.name),
          h('span', { className: 'grh-picker-size' }, formatBytes(file.size)))
      }
      const hookPickerView = hookPicker === null ? null : (() => {
        const picker = hookPicker
        const noneChecked = picker.candidate === null
        return h('div', {
          className: 'grh-picker-backdrop',
          onMouseDown: event => { if (event.target === event.currentTarget) closeHookPicker() },
        },
        h('div', { className: 'grh-picker', role: 'dialog', 'aria-modal': true, 'aria-label': t('picker.title') },
          h('div', { className: 'grh-picker-head' },
            h('div', { style: { minWidth: 0 } },
              h('h3', { className: 'grh-picker-title' }, t('picker.title')),
              h('p', { className: 'grh-picker-sub' }, h('code', null, picker.hookId), ` · ${picker.label} · ${t('picker.subtitle')}`)),
            h('button', {
              type: 'button', className: 'grh-btn grh-btn-ghost grh-btn-icon', 'aria-label': t('editor.close'), title: t('editor.close'),
              disabled: anyBusy, onClick: closeHookPicker,
            }, h(Icon, { name: 'close', size: 14 }))),
          h('div', { className: 'grh-picker-body' },
            actionError !== null ? h('div', { className: 'grh-banner grh-banner-error', role: 'alert', style: { marginBottom: '10px' } },
              h(Icon, { name: 'alert', size: 15 }), h('span', { className: 'grh-banner-text' }, actionError)) : null,
            h('div', { className: 'grh-picker-tree', role: 'radiogroup', 'aria-label': t('picker.title') },
              h('label', { className: 'grh-picker-option grh-picker-option-none' + (noneChecked ? ' grh-picker-option-active' : '') },
                h('input', {
                  type: 'radio', name: 'grh-hook-rule', value: '', checked: noneChecked, disabled: anyBusy, autoFocus: noneChecked,
                  onChange: () => setHookPicker(prev => prev === null ? null : { ...prev, candidate: null }),
                }),
                h('span', { className: 'grh-picker-name' }, t('hooks.none'))),
              ...library.rootMd.map(pickerFile),
              ...library.dirs.map(dir => {
                const open = picker.expanded[dir.name] === true
                return h('div', { key: 'dir:' + dir.name },
                  h('button', {
                    type: 'button', className: 'grh-picker-folder', 'aria-expanded': open, disabled: anyBusy,
                    onClick: () => setHookPicker(prev => prev === null ? null : { ...prev, expanded: { ...prev.expanded, [dir.name]: !open } }),
                  },
                  h(Icon, { name: open ? 'chevron-down' : 'chevron-right', size: 13 }),
                  h(Icon, { name: 'folder', size: 14 }),
                  h('span', { className: 'grh-picker-folder-name' }, dir.name),
                  h('span', { className: 'grh-picker-folder-count' }, String(dir.files.length))),
                  open ? h('div', { className: 'grh-picker-children' },
                    dir.files.length > 0 ? dir.files.map(pickerFile) : h('p', { className: 'grh-empty' }, t('library.folderEmpty'))) : null)
              }),
              !hasAnyRules ? h('p', { className: 'grh-empty' }, library.exists ? t('library.empty') : t('rules.missingRoot')) : null)),
          h('div', { className: 'grh-picker-foot' },
            h('button', { type: 'button', className: 'grh-btn', disabled: anyBusy, onClick: closeHookPicker }, t('editor.cancel')),
            h('button', {
              type: 'button', className: 'grh-btn grh-btn-primary', disabled: anyBusy || picker.candidate === picker.original,
              onClick: () => void confirmHookPicker(),
            }, anyBusy ? t('misc.saving') : t('picker.confirm')))))
      })()

      return h('div', { className: 'grh-page', 'aria-busy': anyBusy },
        h('style', null, CSS),
        h('header', { className: 'grh-header' },
          h('div', { className: 'grh-title-row' },
            h('h2', { className: 'grh-title' }, t('page.title')),
            h('button', {
              type: 'button', className: 'grh-info-btn' + (infoOpen ? ' grh-info-open' : ''),
              title: t('info.label'), 'aria-label': t('info.label'), 'aria-expanded': infoOpen,
              onClick: () => setInfoOpen(value => !value),
            }, h(Icon, { name: 'info', size: 16 }))),
          infoOpen ? h('div', { className: 'grh-help', role: 'note', 'aria-label': t('info.title') },
            h('div', { className: 'grh-help-title' }, t('info.title')),
            h('p', null, t('info.intro')),
            h('ul', null,
              h('li', null, t('info.system')),
              h('li', null, t('info.preStep')),
              h('li', null, t('info.postTool'))),
            h('p', null, t('info.library'))) : null),
        h('div', { className: 'grh-banners' },
          actionError !== null ? banner('error', 'alert', actionError) : null,
          notice !== null ? banner('ok', 'check', notice) : null),

        h('section', { className: 'grh-card', 'aria-label': t('agents.title') },
          h('div', { className: 'grh-row' },
            h('div', { className: 'grh-row-main' },
              h('div', { className: 'grh-card-title-row' },
                h('h3', { className: 'grh-card-title' }, t('agents.title')),
                h('span', { className: 'grh-badge ' + (state.agentsEnabled ? 'grh-badge-on' : 'grh-badge-off') }, state.agentsEnabled ? t('status.enabled') : t('status.disabled')))),
            h(Switch, {
              checked: state.agentsEnabled, disabled: anyBusy, label: t('agents.title'),
              onChange: next => {
                const message = next ? t('confirm.agentsEnable') : t('confirm.agentsDisable')
                if (window.confirm(message)) void applySettings({ agentsEnabled: next }, 'agents')
              },
            })),
          h('div', { className: 'grh-section' },
            h('div', { className: 'grh-meta' },
              h('code', null, state.agents.activePath),
              state.agents.exists ? h('span', null, `${formatBytes(state.agents.size)} · ${formatTime(state.agents.modifiedAt)}`) : null),
            h('div', { className: 'grh-actions' },
              h('button', { type: 'button', className: 'grh-btn', disabled: anyBusy || !state.agentsEnabled, onClick: event => void openAgents(event.currentTarget) },
                h(Icon, { name: 'file', size: 14 }), t('agents.edit'))),
            editor !== null && editor.kind === 'agents' ? editorBlock : null)),

        h('section', { className: 'grh-card', 'aria-label': t('hooks.title') },
          h('div', { className: 'grh-card-head' },
            h('h3', { className: 'grh-card-title' }, t('hooks.title'))),
          h('div', { className: 'grh-hooks-list' },
            HOOK_DEFS.map(hook => {
              const selected = state.hooks?.[hook.id] ?? null
              const missing = selected !== null && !hookFiles.some(file => file.rel === selected)
              return h('div', { key: hook.id, className: 'grh-hook-row' },
                h('div', { className: 'grh-hook-main' },
                  h('code', { className: 'grh-hook-id' }, hook.id),
                  h('span', { className: 'grh-hook-label' }, t(hook.label))),
                h('button', {
                  type: 'button', disabled: anyBusy, 'aria-haspopup': 'dialog',
                  className: 'grh-picker-trigger' + (selected === null ? ' grh-picker-trigger-none' : '') + (missing ? ' grh-picker-trigger-missing' : ''),
                  title: missing ? `${selected} · ${t('hooks.missing')}` : (selected ?? t('hooks.choose')),
                  'aria-label': `${hook.id} · ${t(hook.label)} · ${t('hooks.choose')}：${selected ?? t('hooks.none')}`,
                  onClick: () => openHookPicker(hook),
                },
                h(Icon, { name: 'file', size: 14 }),
                h('span', { className: 'grh-picker-trigger-text' }, missing ? `${selected} · ${t('hooks.missing')}` : (selected ?? t('hooks.none'))),
                h(Icon, { name: 'chevron-down', size: 13 })))
            }))),

        h('section', { className: 'grh-card', 'aria-label': t('library.title') },
          h('div', { className: 'grh-library-head' },
            h('div', { className: 'grh-card-title-row' },
              h(Icon, { name: 'folder', size: 15 }),
              h('h3', { className: 'grh-card-title' }, t('library.title'))),
            h('div', { className: 'grh-actions' },
              h('button', { type: 'button', className: 'grh-btn', disabled: anyBusy || typeof host?.pickDirectory !== 'function', onClick: () => void chooseLibrary() },
                h(Icon, { name: 'folder', size: 14 }), t('rules.chooseFolder')),
              h('button', { type: 'button', className: 'grh-btn', disabled: anyBusy, 'aria-busy': busy === 'refresh', onClick: () => void manualRefresh() },
                h(Icon, { name: 'refresh', size: 14 }), busy === 'refresh' ? t('misc.refreshing') : t('rules.refresh')))),
          state.rulesRoot.length > 0 ? h('div', { className: 'grh-library-path' }, h('code', { title: state.rulesRoot }, state.rulesRoot)) : null,
          !library.exists
            ? h('div', { className: 'grh-banner grh-banner-warn', role: 'alert', style: { marginBottom: '10px' } }, h(Icon, { name: 'alert', size: 15 }), h('span', { className: 'grh-banner-text' }, t('rules.missingRoot')))
            : null,
          h('div', { className: 'grh-section' },
            editor !== null && editor.kind === 'rule' ? editorBlock : null,
            library.exists
              ? (hasAnyRules
                ? h('div', { className: 'grh-tree' },
                    library.rootMd.length > 0
                      ? [
                          h('div', { key: 'root-label', className: 'grh-meta', style: { padding: '4px 8px 2px' } }, t('library.rootFiles')),
                          ...library.rootMd.map(file => h(FileLink, {
                            key: file.rel, file,
                            active: editor !== null && editor.kind === 'rule' && editor.rel === file.rel,
                            onOpen: (item, trigger) => void openRule(item, trigger),
                          })),
                        ]
                      : null,
                    ...library.dirs.map(dir => {
                      const open = expanded[dir.name] === true
                      return h('div', { key: dir.name },
                        h('button', {
                          type: 'button', className: 'grh-folder-head', 'aria-expanded': open,
                          onClick: () => setExpanded(prev => ({ ...prev, [dir.name]: !open })),
                        },
                        h(Icon, { name: open ? 'chevron-down' : 'chevron-right', size: 13 }),
                        h(Icon, { name: 'folder', size: 14 }),
                        h('span', { className: 'grh-folder-name' }, dir.name),
                        h('span', { className: 'grh-folder-count' }, String(dir.files.length))),
                        open
                          ? h('div', { className: 'grh-folder-files' },
                              dir.files.length > 0
                                ? dir.files.map(file => h(FileLink, {
                                    key: file.rel, file,
                                    active: editor !== null && editor.kind === 'rule' && editor.rel === file.rel,
                                    onOpen: (item, trigger) => void openRule(item, trigger),
                                  }))
                                : h('p', { className: 'grh-empty' }, t('library.folderEmpty')))
                          : null)
                    }))
                : h('p', { className: 'grh-empty' }, t('library.empty')))
              : null)), hookPickerView)
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dictionaries))
        const t = ctx.locale.bind(NS)
        const host = { pickDirectory: () => ctx.uiWorkspace.pickDirectory() }
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'global-rules-hooks',
          order: 80,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({ host }),
        }, Page))
      },
    }
  },
})
