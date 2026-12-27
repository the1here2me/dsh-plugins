/**
 * dsh-workspace-tree — Client half.
 *
 * Shadows the sidebar's single `sidebar.workspaces` hole with a project tree.
 * Host state is read through this bundle's authenticated same-origin route.
 * Only React from the browser module table is imported.
 */
window.__ModuleLoader__.load({
  id: 'dsh-workspace-tree',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React
    const NS = 'workspaceTree'
    const API = '/__dsh-workspace-tree'

    const zh = {
      heading: '工作区', addWorkspace: '新建工作区', loading: '正在读取工作区…',
      emptyTitle: '还没有工作区', emptyHint: '点击右上角 +，先命名再选择要绑定的文件夹。',
      emptyButton: '新增工作区', noSessions: '暂无会话', newSession: '新建会话', newFolder: '新建文件夹',
      deleteFolder: '删除空文件夹', openFolder: '打开资源文件夹', renameWorkspace: '重命名工作区', renameSession: '重命名会话', sessionNamePlaceholder: '会话名称',
      removeWorkspace: '移除工作区（保留文件与会话）', deleteSession: '删除会话', rootPath: '根目录',
      purgeWorkspace: '删除异常工作区并清除会话', confirmPurgeWorkspace: '将永久删除该工作区的全部会话记录，用户项目文件不会删除。受影响会话数量：',
      noticePurged: '异常工作区及对应会话已清除', purgeHasRunning: '该工作区还有运行中的会话，请先全部停止',
      folderNameTitle: '新建文件夹', folderNamePlaceholder: '文件夹名称', renameTitle: '重命名工作区',
      workspaceNamePlaceholder: '工作区名称', confirm: '确定', cancel: '取消', loadingDir: '加载中…',
      createWorkspaceTitle: '新建工作区', createWorkspacePlaceholder: '工作区名称（例如：我的学习项目）', nextChooseFolder: '下一步：选择目录',
      bindFolder: '添加工作目录', unbindDirectory: '解除目录绑定（保留文件与会话）', noDirectories: '还没有绑定工作目录，右键工作区或点这里添加',
      noticeNamed: '工作区已创建，右键可随时添加工作目录', noticeBound: '已绑定工作目录', noticeDirectoryUnbound: '已解除目录绑定（文件与会话保留）',
      refreshDirs: '刷新目录', refreshDone: '已同步目录', noticeBindCancelled: '未选择目录，已取消添加', showArchived: '显示已归档', hideArchived: '隐藏已归档', archivedTag: '已归档', archiveSession: '归档会话', unarchiveSession: '取消归档',
      noticeArchived: '会话已归档', noticeUnarchived: '会话已取消归档', copySessionId: '复制会话 ID', copySessionIdFailed: '复制会话 ID 失败',
      copyDirectoryPath: '复制完整路径', copiedDirectoryPath: '已复制目录完整路径', copyDirectoryPathFailed: '复制目录路径失败',
      copyFilePath: '复制文件完整路径', copiedFilePath: '已复制文件完整路径', copyFilePathFailed: '复制文件路径失败', openContainingFolder: '打开所在文件夹',
      confirmDeleteSession: '确定彻底删除这个会话吗？会话记录将被永久移除，不可恢复。运行中或仍在打开的会话无法删除。',
      confirmRemoveWorkspace: '确定移除这个工作区吗？只删除这个工作区及其目录关联，不删除目录文件或会话历史。',
      confirmUnbindDirectory: '确定解除这个目录与工作区的绑定吗？不会删除目录文件或会话历史。',
      confirmDeleteFolder: '确定删除这个空文件夹吗？',
      noticeAdded: '工作区已新增并绑定目录', noticeFolderCreated: '文件夹已创建', noticeRenamed: '工作区已重命名', noticeSessionRenamed: '会话已重命名',
      noticeRemoved: '工作区已移除（文件与会话保留）', noticeFolderDeleted: '空文件夹已删除',
      changeWorkspace: '更换工作区', changeWorkspaceTitle: '更换所属工作区',
      changeWorkspaceHint: '只修改目录与工作区的归属关系，不移动、复制或删除磁盘文件，也不修改会话历史。',
      chooseTargetWorkspace: '目标工作区', noticeWorkspaceChanged: '已更换所属工作区',
      relocateDirectory: '重新绑定目录', changeSessionDirectory: '更换目录',
      pickerTitleChange: '选择会话的新目录',
      pickerSearch: '搜索目录名称…', pickerEmpty: '没有匹配的子目录', pickerSearching: '正在搜索…', pickerSelect: '选择此目录', pickerCurrentDirectory: '当前会话目录（不可选择）', pickerCancel: '取消',
      pickerWarning: '仅变更插件中的会话目录归属，不修改 DSH 会话头或历史正文；确认后立即生效并刷新树。请先关闭该会话页签并停止运行。',
      noTargetWorkspace: '至少需要两个工作区才能更换所属工作区',
      pickerBlockedOpen: '该会话正在顶部页签中打开，请先关闭该页签，再实时更换目录。',
      pickerBlockedRunning: '该会话正在运行，请先停止后再更换目录。', pickerClose: '收起', pickerExpand: '展开',
      pickerTitleNewSession: '选择新会话的工作目录',
      pickerNewSessionHint: '从已绑定工作区的目录树中选择一个具体文件夹作为新会话的工作目录。',
      errorLoad: '读取工作区失败', busy: '正在处理…', sessions: '会话', addWorkspaceShort: '新增工作区', emptyDir: '（空目录）',
      workspaceFolderLabel: '工作区目录', refresh: '实时同步', openSessionAria: '打开会话',
      locateActiveDir: '定位当前会话目录', locateNoSession: '当前没有打开的会话窗口', locateUnbound: '当前会话所在目录未绑定到此工作树', locateNotFound: '未能展开当前会话目录，请刷新目录后重试',
      tabsAria: '已打开的会话', tabMinimize: '最小化（后台继续运行）', tabMoveLeft: '左移', tabMoveRight: '右移',
      tabMoveFirst: '移到头部', tabMoveLast: '移到末尾', tabList: '展开未显示的页签', tabRestoreTitle: '未显示的页签',
      tabRunning: '运行中', tabBackgroundRunning: '后台静默运行中', tabHiddenRunning: '收起的页签中有后台运行任务',
      tabCloseOthers: '关闭其它页签', tabCloseAll: '关闭所有页签',
    }
    const en = {
      heading: 'Workspaces', addWorkspace: 'New workspace', loading: 'Loading workspaces…',
      emptyTitle: 'No workspaces yet', emptyHint: 'Click + in the top-right corner, name it, then choose the folder to bind.',
      emptyButton: 'Add workspace', noSessions: 'No sessions', newSession: 'New session', newFolder: 'New folder',
      deleteFolder: 'Delete empty folder', openFolder: 'Open in file explorer', renameWorkspace: 'Rename workspace', renameSession: 'Rename session', sessionNamePlaceholder: 'Session name',
      removeWorkspace: 'Remove workspace (keep files and sessions)', deleteSession: 'Delete session', rootPath: 'root',
      purgeWorkspace: 'Delete abnormal workspace and its sessions', confirmPurgeWorkspace: 'This permanently deletes every session record in this workspace. User project files are not deleted. Affected sessions: ',
      noticePurged: 'Abnormal workspace and its sessions removed', purgeHasRunning: 'This workspace still has running sessions. Stop all of them first.',
      folderNameTitle: 'New folder', folderNamePlaceholder: 'Folder name', renameTitle: 'Rename workspace',
      workspaceNamePlaceholder: 'Workspace name', confirm: 'OK', cancel: 'Cancel', loadingDir: 'Loading…',
      createWorkspaceTitle: 'New workspace', createWorkspacePlaceholder: 'Workspace name (for example: Study project)', nextChooseFolder: 'Next: choose folder',
      bindFolder: 'Add working directory', unbindDirectory: 'Unbind directory (keep files and sessions)', noDirectories: 'No working directory yet. Right-click the workspace or click here to add one.',
      noticeNamed: 'Workspace created; right-click it to add a directory later', noticeBound: 'Working directory bound', noticeDirectoryUnbound: 'Directory unbound (files and sessions kept)',
      refreshDirs: 'Refresh directories', refreshDone: 'Directories refreshed', noticeBindCancelled: 'No folder chosen; nothing added', showArchived: 'Show archived', hideArchived: 'Hide archived', archivedTag: 'Archived', archiveSession: 'Archive session', unarchiveSession: 'Unarchive session',
      noticeArchived: 'Session archived', noticeUnarchived: 'Session unarchived', copySessionId: 'Copy session ID', copySessionIdFailed: 'Failed to copy session ID',
      copyDirectoryPath: 'Copy full path', copiedDirectoryPath: 'Full directory path copied', copyDirectoryPathFailed: 'Failed to copy directory path',
      copyFilePath: 'Copy full file path', copiedFilePath: 'Full file path copied', copyFilePathFailed: 'Failed to copy file path', openContainingFolder: 'Open containing folder',
      confirmDeleteSession: 'Permanently delete this session? Its records will be removed and cannot be recovered. Running or still-open sessions cannot be deleted.',
      confirmRemoveWorkspace: 'Remove this workspace and its directory links? Bound files and session history are kept.',
      confirmUnbindDirectory: 'Unbind this directory from the workspace? Its files and session history are kept.',
      confirmDeleteFolder: 'Delete this empty folder?',
      noticeAdded: 'Workspace added and bound to its folder', noticeFolderCreated: 'Folder created', noticeRenamed: 'Workspace renamed', noticeSessionRenamed: 'Session renamed',
      noticeRemoved: 'Workspace removed (files and sessions kept)', noticeFolderDeleted: 'Empty folder deleted',
      changeWorkspace: 'Change workspace', changeWorkspaceTitle: 'Change owning workspace',
      changeWorkspaceHint: 'Only changes which workspace owns this directory. No files are moved, copied, or deleted, and session history is unchanged.',
      chooseTargetWorkspace: 'Target workspace', noticeWorkspaceChanged: 'Owning workspace changed',
      relocateDirectory: 'Rebind directory', changeSessionDirectory: 'Change directory',
      pickerTitleChange: 'Choose the new session directory',
      pickerSearch: 'Search folder names…', pickerEmpty: 'No matching subdirectories', pickerSearching: 'Searching…', pickerSelect: 'Select this folder', pickerCurrentDirectory: 'Current session directory (locked)', pickerCancel: 'Cancel',
      pickerWarning: 'Changes only the plugin’s session directory binding and refreshes the tree immediately on confirmation. DSH session headers and message history are not edited. Close this session tab and stop it first.',
      noTargetWorkspace: 'At least two workspaces are needed to change ownership',
      pickerBlockedOpen: 'This session is open in a top tab. Close the tab before changing its directory live.',
      pickerBlockedRunning: 'This session is running. Stop it before changing its directory.', pickerClose: 'Collapse', pickerExpand: 'Expand',
      pickerTitleNewSession: 'Choose the working directory for the new session',
      pickerNewSessionHint: 'Choose a specific folder from the bound workspace tree as the new session working directory.',
      errorLoad: 'Failed to load workspaces', busy: 'Working…', sessions: 'sessions', addWorkspaceShort: 'Add workspace', emptyDir: '(empty folder)',
      workspaceFolderLabel: 'Workspace folder', refresh: 'Live sync', openSessionAria: 'Open session',
      locateActiveDir: 'Locate current session folder', locateNoSession: 'No session window is open', locateUnbound: 'The current session folder is not bound to this workspace tree', locateNotFound: 'Could not reveal the current session folder. Refresh directories and try again.',
      tabsAria: 'Open sessions', tabMinimize: 'Minimize (keeps running in background)', tabMoveLeft: 'Move left', tabMoveRight: 'Move right',
      tabMoveFirst: 'Move to start', tabMoveLast: 'Move to end', tabList: 'Show hidden tabs', tabRestoreTitle: 'Hidden tabs',
      tabRunning: 'Running', tabBackgroundRunning: 'Running silently in background', tabHiddenRunning: 'A hidden tab is running in the background',
      tabCloseOthers: 'Close other tabs', tabCloseAll: 'Close all tabs',
    }
    const dictionaries = { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }

    const CSS = `
.wt-root{display:flex;flex-direction:column;gap:2px;width:100%;height:100%;min-height:0;box-sizing:border-box;padding:4px 6px 10px;overflow-y:auto;overflow-x:hidden;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}
.wt-root *{box-sizing:border-box}
.wt-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 6px 6px;color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}
.wt-head-title{display:inline-flex;align-items:center;gap:5px;min-width:0}
.wt-sync-dot{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary);opacity:.8;flex-shrink:0}
.wt-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;flex-shrink:0}
.wt-icon-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.wt-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.wt-icon-btn:disabled{opacity:.5;cursor:default}
.wt-ico{display:inline-block;flex-shrink:0;vertical-align:middle}
.wt-row{display:flex;align-items:center;gap:4px;width:100%;min-width:0;min-height:28px;margin:0;padding-top:2px;padding-bottom:2px;padding-right:4px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
.wt-row:hover{background:var(--dsw-alias-bg-layer-2)}
.wt-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.wt-file-row{display:flex;align-items:center;gap:4px;width:100%;min-width:0;min-height:25px;padding-top:2px;padding-bottom:2px;padding-right:4px;border-radius:6px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}
.wt-file-row:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.wt-name{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wt-workspace-name{font-size:13px;line-height:20px;font-weight:400;letter-spacing:0}
.wt-chevron{display:inline-flex;align-items:center;justify-content:center;width:16px;height:24px;flex-shrink:0;color:var(--dsw-alias-label-secondary)}
.wt-count{display:inline-flex;align-items:center;justify-content:center;min-width:21px;height:18px;padding:0 6px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:17px;font-variant-numeric:tabular-nums;flex-shrink:0;cursor:default}
.wt-count-active{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.wt-project{display:flex;flex-direction:column;min-width:0}
.wt-tree{display:flex;flex-direction:column;min-width:0}
.wt-message{margin:6px 10px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px;overflow-wrap:anywhere}
.wt-message-error{color:var(--dsw-alias-state-error-primary)}
.wt-notice{position:sticky;top:0;z-index:6;display:flex;gap:6px;align-items:flex-start;padding:7px 9px;margin:2px 0 4px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-overlay);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.wt-notice-ok{color:var(--dsw-alias-state-success-primary)}
.wt-notice-error{color:var(--dsw-alias-state-error-primary)}
.wt-empty{display:flex;flex-direction:column;gap:8px;padding:16px 10px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}
.wt-empty-title{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:600}
.wt-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:29px;padding:4px 11px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:19px;cursor:pointer}
.wt-btn:hover:not(:disabled){opacity:.82}
.wt-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.wt-btn:disabled{opacity:.5;cursor:default}
.wt-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.wt-popover{position:fixed;z-index:9990;box-sizing:border-box;width:min(284px,calc(100vw - 24px));max-height:340px;overflow-y:auto;padding:4px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-menu-surface-fill,var(--dsw-alias-bg-overlay));backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.4}
.wt-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px 6px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.wt-pop-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;color:var(--dsw-alias-label-primary)}
.wt-pop-list{display:flex;flex-direction:column;gap:0;padding-top:4px}
.wt-pop-session{display:flex;align-items:center;gap:6px;width:100%;min-width:0;min-height:34px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.4;text-align:left;cursor:pointer}
.wt-pop-session:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wt-pop-session:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.wt-pop-session-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wt-pop-session-sub{flex-shrink:0;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.4}
.wt-pop-empty{min-height:34px;padding:8px;color:var(--dsw-alias-label-secondary);font-size:13px}
.wt-menu{position:fixed;z-index:10000;min-width:188px;max-width:280px;padding:4px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-overlay)}
.wt-menu-item{display:flex;align-items:center;gap:7px;width:100%;padding:6px 9px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:19px;text-align:left;cursor:pointer;white-space:normal}
.wt-menu-item:hover{background:var(--dsw-alias-bg-layer-2)}
.wt-menu-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.wt-menu-danger{color:var(--dsw-alias-state-error-primary)}
.wt-menu-sep{height:0.5px;margin:4px 5px;background:var(--dsw-alias-border-l1)}
.wt-overlay{position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;padding:20px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.wt-dialog{width:min(360px,92vw);padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary)}
.wt-dialog-title{margin:0 0 9px;font-size:14px;line-height:22px;font-weight:600}
.wt-input{display:block;width:100%;height:32px;padding:5px 9px;margin:0 0 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
.wt-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;border-color:var(--dsw-alias-brand-primary)}
.wt-dialog-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px}

/* Native DSH sidebar pass: flat rows, native metrics/tokens, no pill counts or boxed notices. */
.wt-root{gap:0;padding:0 0 16px;font-size:14px;line-height:20px;color:var(--dsw-alias-label-primary)}
.wt-head{height:36px;padding:0 0 0 calc(var(--dsh-sidebar-row-padding, 8px) + 2px);margin:0 0 2px;gap:6px;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:20px;font-weight:500}
.wt-head-title{gap:0}
.wt-sync-dot{display:none}
.wt-head .wt-icon-btn{width:24px;height:24px;border-radius:var(--dsw-radius-md, 8px);color:var(--dsw-alias-label-tertiary)}
.wt-head .wt-icon-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary)}
.wt-row,.wt-file-row{gap:var(--dsh-sidebar-label-gap, 6px);height:32px;min-height:32px;padding-top:0;padding-bottom:0;border-radius:var(--dsw-radius-md, 8px);font-size:14px;line-height:20px;color:var(--dsw-alias-label-primary)}
.wt-row:hover,.wt-file-row:hover{background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2))}
.wt-row:active,.wt-file-row:active{background:var(--dsw-alias-interactive-bg-pressed, var(--dsw-alias-bg-layer-2))}
/* 2026-12-21 @dxy: 当前会话所属目录用淡灰底持续标识，定位按钮滚动到该行 */
.wt-row.wt-active-dir,.wt-row.wt-active-dir:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.wt-row.wt-active-dir:active{background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.wt-row.wt-dir-missing,.wt-row.wt-dir-missing:hover,.wt-row.wt-dir-missing:active{color:var(--dsw-alias-state-error-primary)}
.wt-row.wt-dir-missing .wt-chevron,.wt-row.wt-dir-missing [data-icon="folder"],.wt-row.wt-dir-missing [data-icon="folder-open"],.wt-row.wt-dir-missing .wt-count{color:var(--dsw-alias-state-error-primary)}
.wt-file-row{height:30px;min-height:30px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.wt-workspace-name{font-size:13px;line-height:20px;font-weight:400;letter-spacing:0}
.wt-chevron{width:14px;height:20px;color:var(--dsw-alias-label-tertiary)}
.wt-row [data-icon="folder"]{color:var(--dsw-alias-label-tertiary)}
.wt-row [data-icon="folder-open"]{color:var(--dsw-alias-state-business-primary)}
.wt-row [data-icon="folder"],.wt-row [data-icon="folder-open"] path{fill:currentColor;stroke:none}
.wt-file-row .wt-ico{color:var(--dsw-alias-label-tertiary)}
.wt-count,.wt-count-active{display:inline;height:auto;min-width:0;margin:0 0 0 2px;padding:0;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:20px;font-weight:400;font-variant-numeric:tabular-nums;cursor:default}
.wt-count:hover,.wt-count-active:hover{color:var(--dsw-alias-label-primary)}
.wt-message{padding-left:calc(var(--dsh-sidebar-row-padding, 8px) + 2px);margin:6px 0;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:20px}
.wt-message-error{color:var(--dsw-alias-state-error-primary)}
.wt-notice{position:static;z-index:auto;display:flex;align-items:center;gap:6px;padding:2px 0 4px calc(var(--dsh-sidebar-row-padding, 8px) + 2px);margin:0;border:0;border-radius:0;background:transparent;font-size:12px;line-height:18px}
.wt-notice-ok{color:var(--dsw-alias-label-tertiary)}
.wt-notice-error{color:var(--dsw-alias-state-error-primary)}
.wt-notice .wt-icon-btn{width:18px;height:18px;color:inherit;opacity:.75}
.wt-empty{gap:2px;padding:12px 0 12px calc(var(--dsh-sidebar-row-padding, 8px) + 2px);color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:20px}
.wt-empty-title{color:var(--dsw-alias-label-tertiary);font-size:13px;font-weight:500}
.wt-empty .wt-btn{display:none}
.wt-pending-row .wt-name{color:var(--dsw-alias-label-secondary)}
.wt-pending-status{flex:none;margin-left:2px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:20px}
.wt-dialog{border-radius:var(--dsw-radius-lg, 12px)}
.wt-dialog-title{font-size:15px;line-height:22px;font-weight:500}
.wt-btn{border-radius:var(--dsw-radius-md, 8px);font-size:13px}
.wt-menu{border-radius:var(--dsw-radius-lg, 10px);padding:5px}
.wt-menu-item{gap:8px;padding:6px 10px;border-radius:var(--dsw-radius-sm, 6px);font-size:13px;line-height:20px}
.wt-popover{border-radius:var(--dsw-radius-lg);padding:4px}
.wt-head-actions{display:inline-flex;align-items:center;gap:0}
.wt-spinning .wt-ico{animation:wt-spin .8s linear infinite}
@keyframes wt-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
.wt-add-directory{display:block;width:auto;height:auto;min-height:28px;margin:2px 0 2px 8px;padding:3px 8px;border:0;border-radius:var(--dsw-radius-md, 8px);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer}
.wt-add-directory:hover{background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-secondary)}
.wt-archived-toggle{display:flex;align-items:center;gap:6px;width:100%;height:32px;margin-top:4px;padding:0 8px 0 calc(var(--dsh-sidebar-row-padding, 8px) + 2px);border:0;border-radius:var(--dsw-radius-md, 8px);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
.wt-archived-toggle:hover{background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-secondary)}
.wt-archived-toggle[aria-pressed="true"]{color:var(--dsw-alias-label-primary)}
.wt-archived-toggle .wt-name{flex:1}
.wt-archived-list{display:flex;flex-direction:column;margin-top:2px}
.wt-archived-row{height:30px;min-height:30px;padding-left:calc(var(--dsh-sidebar-row-padding, 8px) + 14px);font-size:13px;color:var(--dsw-alias-label-secondary)}
.wt-archived-row .wt-ico{color:var(--dsw-alias-label-tertiary)}
.wt-archived-folder{flex:none;max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:20px}
.wt-pop-session-archived{color:var(--dsw-alias-label-tertiary)}
.wt-popover-suppressed{z-index:1099;pointer-events:none}

/* The workspace area owns both scroll axes; the host sidebar itself must not grow. */
.wt-root{flex:1 1 auto;width:100%;max-width:100%;height:100%;max-height:100%;min-height:0;min-width:0;overflow:hidden;padding:0}
.wt-head{flex:none}
.wt-notice{flex:none}
.wt-scroll{flex:1 1 auto;width:100%;max-width:100%;min-width:0;min-height:0;overflow:auto;scrollbar-gutter:stable;overscroll-behavior:contain;padding-bottom:16px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.wt-scroll::-webkit-scrollbar{width:6px;height:6px}
.wt-scroll::-webkit-scrollbar-track{background:transparent}
.wt-scroll::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:3px}
.wt-scroll-content{display:flex;flex-direction:column;width:max-content;min-width:100%}
/* 2026-12-21 @dxy修改: 旧 flex 把计数挤到行尾，长名称时易不可见；改为按内容宽度紧跟名称 */
/* .wt-name{flex:1 0 auto;min-width:max-content;overflow:visible;text-overflow:clip;white-space:nowrap} */
.wt-name{flex:0 0 auto;min-width:max-content;overflow:visible;text-overflow:clip;white-space:nowrap}
/* @dxy: 归档行和归档开关保持原右侧对齐，不影响非计数布局 */
.wt-archived-row .wt-name{flex:1 0 auto}
.wt-head .wt-refresh-done:disabled{opacity:1;color:var(--dsw-alias-label-primary)}
.wt-input:focus,.wt-input:focus-visible{outline:none;border-color:var(--dsw-static-deepseek-400);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-static-deepseek-400) 22%,transparent)}
body[data-ds-dark-theme] .wt-input:focus,body[data-ds-dark-theme] .wt-input:focus-visible{border-color:color-mix(in srgb,var(--dsw-static-neutral-bluish-50) 55%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-static-neutral-bluish-50) 16%,transparent)}

/* In-memory session tabs, laid over the native title row only while a Session is shown. */
.wt-tabs{position:fixed;z-index:80;box-sizing:border-box;display:flex;align-items:center;gap:5px;min-width:0;padding:1px 3px 1px 0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:12px;line-height:20px;-webkit-app-region:no-drag;pointer-events:auto}
.wt-tabs *{box-sizing:border-box}
.wt-tabs-strip{display:flex;align-items:center;gap:4px;flex:1 1 auto;min-width:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none}
.wt-tabs-strip::-webkit-scrollbar{display:none}
/* 2026-12-21 @dxy修改: 旧值允许页签被挤到 80px 才收纳；改为固定 170px，宽度不足时立即进入溢出菜单 */
/* .wt-tab{position:relative;display:flex;align-items:center;gap:5px;flex:0 1 180px;width:180px;min-width:80px;max-width:170px;height:28px;padding:0 28px 0 10px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;white-space:nowrap;cursor:pointer} */
.wt-tab{position:relative;display:flex;align-items:center;gap:5px;flex:0 0 170px;width:170px;min-width:0;max-width:170px;height:28px;padding:0 28px 0 10px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;white-space:nowrap;cursor:pointer}
.wt-tab:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,var(--dsw-alias-bg-base))}
.wt-tab-active,.wt-tab-active:hover{border:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary)}
.wt-tab-active.wt-tab-active-focused,.wt-tab-active.wt-tab-active-focused:hover{border:0;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 30%,transparent);color:var(--dsw-alias-label-primary)}
.wt-tab:focus-visible,.wt-tab-x:focus-visible,.wt-tabs-more:focus-visible,.wt-tab-restore-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.wt-tab-title{display:block;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:1.4}
.wt-tab-mode{display:inline-block;flex:none;height:auto;padding:0 2px;border-radius:0;background:transparent;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.4;font-weight:400;letter-spacing:0;white-space:nowrap}
.wt-tab-active .wt-tab-mode{background:transparent;color:var(--dsw-alias-label-secondary)}
.wt-tab .wt-tab-mode-running,.wt-tab-active .wt-tab-mode-running{position:relative;z-index:0;color:var(--dsw-alias-brand-primary,#3b82f6);animation:wt-tab-running-pulse 1.3s ease-in-out infinite}
.wt-tab-mode-running::before{content:'';position:absolute;inset:-3px -4px;z-index:-1;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#3b82f6) 20%,transparent);pointer-events:none}
@keyframes wt-tab-running-pulse{0%,100%{opacity:1}50%{opacity:.38}}
/* 2026-12-23 @dxy修改: 旧规则在系统开启“减少动态效果”时关闭运行中页签标记的脉冲，导致用户看不到闪烁；按要求移除该禁用覆盖，始终保留上方基础透明度动画 */
/* @media (prefers-reduced-motion:reduce){.wt-tab .wt-tab-mode-running,.wt-tab-active .wt-tab-mode-running{animation:none;opacity:.9}} */
.wt-tab-x{position:absolute;top:4px;right:4px;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:15px;line-height:1;cursor:pointer;opacity:0;pointer-events:none}
.wt-tab:hover .wt-tab-x,.wt-tab:focus-within .wt-tab-x,.wt-tab-active .wt-tab-x{opacity:1;pointer-events:auto}
.wt-tab-x:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.wt-tabs-more{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.wt-tabs-more:hover,.wt-tabs-more[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary)}
.wt-tabs-more.wt-tabs-more-running{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#3b82f6) 20%,transparent);color:var(--dsw-alias-brand-primary,#3b82f6);animation:wt-tab-running-pulse 1.3s ease-in-out infinite}
.wt-tabs-menu .wt-menu-item:disabled{opacity:.42;cursor:default}
.wt-tabs-menu .wt-menu-item:disabled:hover{background:transparent}
/* 2026-12-21 @dxy修改: 旧 z-index 10010 高于 DSH 原生菜单 1100，会把右键菜单盖住；降到 1090，让原生菜单叠在可见折叠框上方 */
/* .wt-tabs-restore{position:fixed;z-index:10010;width:264px;max-height:310px;overflow-y:auto;padding:5px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary)} */
.wt-tabs-restore{position:fixed;z-index:1090;width:264px;max-height:310px;overflow-y:auto;padding:5px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary)}
.wt-tabs-restore-head{padding:4px 7px 6px;border-bottom:0.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:17px}
.wt-tabs-restore-list{display:flex;flex-direction:column;gap:1px;padding-top:4px}
.wt-tab-restore-row{display:flex;align-items:center;gap:6px;width:100%;min-width:0;padding:6px 7px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer}
.wt-tab-restore-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.wt-tab-restore-row.wt-tab-restore-active{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 9%,transparent);color:var(--dsw-alias-label-primary)}
.wt-tab-restore-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wt-tabs-restore-empty{padding:10px 7px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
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
      if (!response.ok || data?.ok === false) throw new Error(data?.error || `请求失败（HTTP ${response.status}）`)
      return data
    }
    const api = {
      state: () => request('/state'),
      dir: path => request('/dir?path=' + encodeURIComponent(path)),
      addWorkspace: (path, title) => request('/workspace/add', { method: 'POST', body: JSON.stringify({ path, ...(title === undefined ? {} : { title }) }) }),
      createPendingWorkspace: title => request('/workspace/pending/create', { method: 'POST', body: JSON.stringify({ title }) }),
      bindPendingWorkspace: (id, path) => request('/workspace/bind', { method: 'POST', body: JSON.stringify({ id, path }) }),
      removeDirectory: (id, path) => request('/workspace/directory/remove', { method: 'POST', body: JSON.stringify({ id, path }) }),
      moveDirectory: (fromId, toId, path) => request('/workspace/directory/move', { method: 'POST', body: JSON.stringify({ fromId, toId, path }) }),
      relocateWorkspace: (workspaceId, oldRoot, newRoot) => request('/workspace/relocate', { method: 'POST', body: JSON.stringify({ workspaceId, oldRoot, newRoot }) }),
      relocateSession: (sessionId, toCwd) => request('/session/relocate', { method: 'POST', body: JSON.stringify({ sessionId, toCwd }) }),
      renameWorkspace: (id, title) => request('/workspace/rename', { method: 'POST', body: JSON.stringify({ id, title }) }),
      removeWorkspace: id => request('/workspace/remove', { method: 'POST', body: JSON.stringify({ id }) }),
      purgeWorkspace: id => request('/workspace/purge-abnormal', { method: 'POST', body: JSON.stringify({ id }) }),
      createFolder: (parent, name) => request('/folder/create', { method: 'POST', body: JSON.stringify({ parent, name }) }),
      deleteFolder: path => request('/folder/delete', { method: 'POST', body: JSON.stringify({ path }) }),
      openFolder: path => request('/folder/open', { method: 'POST', body: JSON.stringify({ path }) }),
      openFileFolder: path => request('/file/open-folder', { method: 'POST', body: JSON.stringify({ path }) }),
      createSession: cwd => request('/session/create', { method: 'POST', body: JSON.stringify({ cwd }) }),
      // @dxy 2026-12-22: 左上角新会话先解析默认工作区，没有时由 Host 自动创建并绑定
      resolveDefaultWorkspace: () => request('/workspace/default/resolve', { method: 'POST' }),
      deleteSession: sessionId => request('/session/delete', { method: 'POST', body: JSON.stringify({ sessionId }) }),
    }

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }
    function normPath(value) {
      return String(value).replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
    }
    function isUnder(candidate, root) {
      const c = normPath(candidate)
      const r = normPath(root)
      return c === r || c.startsWith(r + '\\')
    }
    // @dxy 2026-12-21: 返回从已绑定根目录到目标目录的逐级路径，供定位展开祖先目录
    function directoryPathChain(root, target) {
      const rawRoot = String(root).replace(/[\\/]+$/, '')
      const rawTarget = String(target).replace(/[\\/]+$/, '')
      const normalizedRoot = normPath(rawRoot)
      const normalizedTarget = normPath(rawTarget)
      if (normalizedTarget !== normalizedRoot && !normalizedTarget.startsWith(normalizedRoot + '\\')) return []
      const chain = [rawRoot]
      let cursor = rawRoot
      for (const part of rawTarget.slice(rawRoot.length).split(/[\\/]+/).filter(Boolean)) {
        cursor += '\\' + part
        chain.push(cursor)
      }
      return chain
    }
    function sessionDirectory(session) {
      return typeof session?.directory === 'string' && session.directory.length > 0 ? session.directory : session?.cwd
    }
    function formatRelativeTime(ms) {
      if (!Number.isFinite(ms)) return ''
      const delta = Math.max(0, Date.now() - ms)
      if (delta < 60000) return '刚刚'
      if (delta < 3600000) return `${Math.floor(delta / 60000)} 分钟前`
      if (delta < 86400000) return `${Math.floor(delta / 3600000)} 小时前`
      return new Date(ms).toLocaleDateString()
    }

    function Icon(props) {
      const size = props.size ?? 15
      const common = {
        'data-icon': props.name, className: 'wt-ico', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }
      switch (props.name) {
        case 'chevron-right': return h('svg', common, h('path', { d: 'M9 5l7 7-7 7' }))
        case 'chevron-down': return h('svg', common, h('path', { d: 'M5 9l7 7 7-7' }))
        case 'plus': return h('svg', common, h('path', { d: 'M12 5v14M5 12h14' }))
        case 'folder': return h('svg', common, h('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }))
        case 'folder-open': return h('svg', common, h('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V10H5a2 2 0 0 0-2 2z' }), h('path', { d: 'M5 10h16l-2 8a2 2 0 0 1-2 1.6H5a2 2 0 0 1-2-2.3L4.2 11A1 1 0 0 1 5 10z' }))
        case 'file': return h('svg', common, h('path', { d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z' }), h('path', { d: 'M14 3v5h5' }))
        case 'folder-plus': return h('svg', common, h('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }), h('path', { d: 'M12 11v6M9 14h6' }))
        case 'trash': return h('svg', common, h('path', { d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6' }))
        case 'edit': return h('svg', common, h('path', { d: 'M12 20h9' }), h('path', { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z' }))
        case 'message': return h('svg', common, h('path', { d: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z' }))
        case 'refresh': return h('svg', common, h('path', { d: 'M20 11a8 8 0 0 0-14.6-4.2L4 8' }), h('path', { d: 'M4 4v4h4' }), h('path', { d: 'M4 13a8 8 0 0 0 14.6 4.2L20 16' }), h('path', { d: 'M20 20v-4h-4' }))
        case 'locate': return h('svg', common, h('circle', { cx: 12, cy: 12, r: 7 }), h('circle', { cx: 12, cy: 12, r: 2.2 }), h('path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3' }))
        case 'check': return h('svg', common, h('path', { d: 'M5 12.5l4.2 4.2L19 7' }))
        case 'archive': return h('svg', common, h('path', { d: 'M4 5h16v4H4zM6 9v9a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9M10 13h4' }))
        case 'copy': return h('svg', common, h('rect', { x: 8, y: 8, width: 12, height: 12, rx: 2 }), h('path', { d: 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2' }))
        case 'link': return h('svg', common, h('path', { d: 'M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4' }))
        case 'close': return h('svg', common, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
        default: return null
      }
    }

    function countLabel(list) {
      return `${list.filter(session => session.running === true).length}-${list.length}`
    }

    function modeInfo(preset) {
      const key = String(preset ?? '').trim().toLowerCase()
      const known = {
        cordis: ['创造', '创造模式'], standard: ['标准', '标准模式'], ptc: ['PTC', 'PTC 模式'],
        chat: ['聊天', '聊天模式'], minimal: ['极简', '极简模式'],
      }
      if (Object.prototype.hasOwnProperty.call(known, key)) return { label: known[key][0], title: known[key][1] }
      if (key.length === 0) return { label: '会话', title: '会话模式' }
      return { label: key.slice(0, 2).toUpperCase(), title: `${preset} 模式` }
    }

    function TabAnchor() {
      return h('span', { 'data-wt-tab-anchor': '', style: { display: 'none' } })
    }

    /**
     * In-memory open-session tabs. This component lives in `shell.overlay`, so
     * blank/new-session transitions never unmount its order/minimized state.
     * `TabAnchor` marks the native header's utility group for placement only.
     */
    function SessionTabs(props) {
      const { host } = props
      const t = host.t
      const readSnapshot = () => host.getSnapshot()
      const [snapshot, setSnapshot] = useState(readSnapshot)
      useEffect(() => {
        let alive = true
        const update = () => { if (alive) setSnapshot(readSnapshot()) }
        update()
        const dispose = host.subscribe(update)
        return () => { alive = false; if (typeof dispose === 'function') dispose() }
      }, [host])
      // @dxy 2026-12-21: 订阅 DSH 原生主面板选择，null 为会话、非 null 为任意插件主页面
      const [panelInfo, setPanelInfo] = useState(() => host.getPanelInfo())
      useEffect(() => {
        let alive = true
        const update = () => { if (alive) setPanelInfo(host.getPanelInfo()) }
        update()
        const dispose = host.subscribePanel(update)
        return () => { alive = false; if (typeof dispose === 'function') dispose() }
      }, [host])
      const conversationVisible = (panelInfo?.activePanelId ?? null) === null
      const byId = snapshot?.byId ?? {}
      const rows = Object.values(byId)
      const activeRow = rows.find(row => (row.retainedBy?.mainView ?? 0) > 0)
      const activeId = activeRow?.id ?? activeRow?.sessionId ?? null
      const [order, setOrder] = useState([])
      const [minimized, setMinimized] = useState(() => new Set())
      const [menu, setMenu] = useState(null)
      const [restoreOpen, setRestoreOpen] = useState(false)
      // @dxy修改 2026-12-21: 旧版为保住焦点锚点隐藏了折叠框；现在保持可见并让原生菜单叠在它上方
      // const [restoreHiddenForMenu, setRestoreHiddenForMenu] = useState(false)
      const [restoreKeptForMenu, setRestoreKeptForMenu] = useState(false)
      const [nativeMenuOpen, setNativeMenuOpen] = useState(false)
      const [restorePos, setRestorePos] = useState({ left: 0, top: 0 })
      const [overflowIds, setOverflowIds] = useState([])
      const [rect, setRect] = useState(null)
      const [windowFocused, setWindowFocused] = useState(true)
      const [prefsLoaded, setPrefsLoaded] = useState(false)
      const barRef = useRef(null)
      const stripRef = useRef(null)
      const previousActive = useRef(null)
      const closedAllRef = useRef(false)
      const pendingReleaseRef = useRef(false)
      const closedWriteRef = useRef(Promise.resolve())
      const tabsWriteRef = useRef(Promise.resolve())
      const missingTabsTimerRef = useRef(null)
      const closeRestore = useCallback(() => {
        setRestoreOpen(false)
        setRestoreKeptForMenu(false)
      }, [])

      const persistClosedAll = useCallback(closed => {
        closedAllRef.current = closed
        closedWriteRef.current = closedWriteRef.current.catch(() => {}).then(() => host.setTabsClosedAll?.(closed)).catch(error => {
          console.error('[workspace-tree] save closed-tabs state failed', error)
        })
      }, [host])

      useEffect(() => {
        let alive = true
        const load = typeof host.getTabsState === 'function'
          ? host.getTabsState()
          : Promise.resolve(host.getTabsClosedAll?.()).then(closedAll => ({ closedAll, order: [], minimized: [] }))
        Promise.resolve(load).then(value => {
          if (!alive) return
          const state = value ?? {}
          closedAllRef.current = state.closedAll === true
          if (Array.isArray(state.order)) setOrder(state.order.filter(id => typeof id === 'string' && id.length > 0))
          if (Array.isArray(state.minimized)) setMinimized(new Set(state.minimized.filter(id => typeof id === 'string' && id.length > 0)))
          setPrefsLoaded(true)
        }).catch(error => {
          console.error('[workspace-tree] load closed-tabs state failed', error)
          if (alive) setPrefsLoaded(true)
        })
        return () => { alive = false }
      }, [host])

      useEffect(() => {
        if (!prefsLoaded) return
        const snapshot = { order: [...order], minimized: [...minimized] }
        tabsWriteRef.current = tabsWriteRef.current.catch(() => {}).then(() => host.setTabsState?.(snapshot)).catch(error => {
          console.error('[workspace-tree] save tab layout failed', error)
        })
      }, [order, minimized, prefsLoaded, host])

      useEffect(() => {
        // A startup click may be unrelated to session opening. Do not release
        // closed-all immediately: wait until that input actually produces a
        // non-null active session (native New/Open), then keep that session.
        const markUserInput = () => {
          if (closedAllRef.current) pendingReleaseRef.current = true
        }
        window.addEventListener('pointerdown', markUserInput, true)
        window.addEventListener('keydown', markUserInput, true)
        return () => {
          window.removeEventListener('pointerdown', markUserInput, true)
          window.removeEventListener('keydown', markUserInput, true)
        }
      }, [])

      useEffect(() => {
        const onWindowFocus = () => setWindowFocused(true)
        const onWindowBlur = () => setWindowFocused(false)
        const onVisibility = () => setWindowFocused(document.visibilityState !== 'hidden' && document.hasFocus())
        window.addEventListener('focus', onWindowFocus)
        window.addEventListener('blur', onWindowBlur)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          window.removeEventListener('focus', onWindowFocus)
          window.removeEventListener('blur', onWindowBlur)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [])

      // @dxy修改 2026-12-21: 离开会话主视图时收起页签的浮层菜单，返回后不残留
      useEffect(() => {
        if (conversationVisible) return
        setMenu(null)
        closeRestore()
      }, [conversationVisible, closeRestore])

      useLayoutEffect(() => {
        if (!prefsLoaded || activeId === null) return
        if (closedAllRef.current) {
          if (pendingReleaseRef.current) {
            pendingReleaseRef.current = false
            persistClosedAll(false)
          } else {
            // DSH restores or creates a blank main view at startup. The user
            // deliberately closed every tab earlier, so dismiss that automatic
            // view instead of turning it into a fresh tab. Unrelated pointer
            // or keyboard activity never clears this preference.
            try { host.clearSession() } catch (error) { console.error('[workspace-tree] clear automatic startup view failed', error) }
            return
          }
        }
        setOrder(prev => prev.includes(activeId) ? prev : [...prev, activeId])
        if (previousActive.current !== null && previousActive.current !== activeId) {
          setMinimized(prev => {
            if (!prev.has(activeId)) return prev
            const next = new Set(prev)
            next.delete(activeId)
            return next
          })
        }
        previousActive.current = activeId
      }, [activeId, prefsLoaded, host])

      useEffect(() => {
        const restoreRequested = event => {
          const id = event?.detail?.sessionId
          persistClosedAll(false)
          if (typeof id !== 'string' || id.length === 0) return
          setOrder(prev => prev.includes(id) ? prev : [...prev, id])
          setMinimized(prev => {
            if (!prev.has(id)) return prev
            const next = new Set(prev)
            next.delete(id)
            return next
          })
        }
        const newSessionRequested = () => persistClosedAll(false)
        window.addEventListener('workspace-tree:session-open-request', restoreRequested)
        window.addEventListener('workspace-tree:session-new-request', newSessionRequested)
        return () => {
          window.removeEventListener('workspace-tree:session-open-request', restoreRequested)
          window.removeEventListener('workspace-tree:session-new-request', newSessionRequested)
        }
      }, [persistClosedAll])

      useEffect(() => {
        const removeDeleted = event => {
          const id = event?.detail?.sessionId
          if (typeof id !== 'string' || id.length === 0) return
          setOrder(prev => prev.filter(item => item !== id))
          setMinimized(prev => {
            if (!prev.has(id)) return prev
            const next = new Set(prev)
            next.delete(id)
            return next
          })
          if (id !== activeId) return
          const next = order.find(item => item !== id && !minimized.has(item) && byId[item] !== undefined)
          if (next === undefined) persistClosedAll(true)
          // The deleted Agent can still be the current retained row for a tick.
          // Let DSH finish that removal, then leave the now-dead view.
          window.setTimeout(() => {
            try {
              if (next !== undefined) host.openSession(next)
              else host.clearSession()
            } catch (error) { console.error('[workspace-tree] switch after deleted tab failed', error) }
          }, 650)
        }
        window.addEventListener('workspace-tree:session-deleted', removeDeleted)
        return () => window.removeEventListener('workspace-tree:session-deleted', removeDeleted)
      }, [activeId, order, minimized, byId, host, persistClosedAll])

      useEffect(() => {
        if (!prefsLoaded || rows.length === 0) return undefined
        const present = new Set(rows.map(row => row.id ?? row.sessionId))
        const missing = order.filter(id => !present.has(id))
        if (missingTabsTimerRef.current !== null) {
          clearTimeout(missingTabsTimerRef.current)
          missingTabsTimerRef.current = null
        }
        if (missing.length === 0) return undefined
        // Session lists can be briefly incomplete during refresh or client
        // remount. Keep persisted tabs and only prune ids still absent later.
        missingTabsTimerRef.current = setTimeout(() => {
          missingTabsTimerRef.current = null
          const current = readSnapshot()?.byId ?? {}
          const alive = new Set(Object.values(current).map(row => row.id ?? row.sessionId))
          const gone = missing.filter(id => !alive.has(id))
          if (gone.length === 0) return
          setOrder(prev => prev.filter(id => !gone.includes(id)))
          setMinimized(prev => {
            let changed = false
            for (const id of gone) if (prev.has(id)) changed = true
            if (!changed) return prev
            const next = new Set(prev)
            for (const id of gone) next.delete(id)
            return next
          })
        }, 5000)
        return () => {
          if (missingTabsTimerRef.current !== null) {
            clearTimeout(missingTabsTimerRef.current)
            missingTabsTimerRef.current = null
          }
        }
      }, [snapshot, order, prefsLoaded])

      useEffect(() => {
        if (!restoreOpen) return undefined
        const close = event => {
          // @dxy修改 2026-12-21: 原生菜单打开期间不卸载可见的折叠框，避免 DSH 判定焦点锚点消失而关闭菜单
          if (restoreKeptForMenu) return
          if (event.target?.closest?.('.wt-tabs-restore, .wt-tabs-more') !== null && event.target?.closest?.('.wt-tabs-restore, .wt-tabs-more') !== undefined) return
          closeRestore()
        }
        window.addEventListener('pointerdown', close, true)
        return () => window.removeEventListener('pointerdown', close, true)
      }, [restoreOpen, restoreKeptForMenu, closeRestore])

      // @dxy 2026-12-21: 跟踪原生菜单开关；菜单关闭后解除防卸载保护，折叠框保持可见并恢复普通外部点击关闭
      useEffect(() => {
        let alive = true
        const sync = () => { if (alive) setNativeMenuOpen(host.hasOpenMenu()) }
        sync()
        const dispose = host.subscribeMenu(sync)
        return () => { alive = false; if (typeof dispose === 'function') dispose() }
      }, [host])
      useEffect(() => {
        if (restoreKeptForMenu && !nativeMenuOpen) setRestoreKeptForMenu(false)
      }, [restoreKeptForMenu, nativeMenuOpen])

      useEffect(() => {
        if (menu === null) return undefined
        const close = event => {
          if (event.target?.closest?.('.wt-tabs-menu') !== null && event.target?.closest?.('.wt-tabs-menu') !== undefined) return
          setMenu(null)
        }
        const closeKey = event => { if (event.key === 'Escape') setMenu(null) }
        const closeBlur = () => setMenu(null)
        window.addEventListener('pointerdown', close, true)
        window.addEventListener('keydown', closeKey, true)
        window.addEventListener('blur', closeBlur)
        return () => {
          window.removeEventListener('pointerdown', close, true)
          window.removeEventListener('keydown', closeKey, true)
          window.removeEventListener('blur', closeBlur)
        }
      }, [menu])

      // Keep the active tab reachable after switching through the dropdown,
      // a sidebar click, or a reorder. Only the strip scrolls, never the page.
      useEffect(() => {
        // @dxy修改 2026-12-21: 非会话主视图不滚动已隐藏的页签条
        if (activeId === null || !conversationVisible) return undefined
        const frame = requestAnimationFrame(() => {
          const strip = stripRef.current
          const tab = strip?.querySelector('[data-wt-tab-active="true"]')
          if (!strip || !tab) return
          const viewport = strip.getBoundingClientRect()
          const box = tab.getBoundingClientRect()
          if (box.left < viewport.left) strip.scrollLeft -= viewport.left - box.left
          else if (box.right > viewport.right) strip.scrollLeft += box.right - viewport.right
        })
        return () => cancelAnimationFrame(frame)
      }, [activeId, order, minimized, conversationVisible])

      const total = order.length
      const hasTabs = total > 0
      const activeBlank = activeRow?.blank === true
      useLayoutEffect(() => {
        // @dxy修改 2026-12-21: 仅在没有页签时清空坐标；切到插件页只停止观察并保留上次几何，
        // 返回会话时先同步测量（绘制前完成），避免首帧隐藏页签栏露出原生会话标题栏造成闪烁。
        if (!hasTabs) {
          setRect(null)
          return undefined
        }
        if (!conversationVisible) return undefined
        let frame = 0
        let observedHeader = null
        let observedTitleRow = null
        let observedUtilities = null
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => schedule()) : null
        const measure = () => {
          const anchor = document.querySelector('[data-wt-tab-anchor]')
          const header = anchor?.closest?.('header') ?? document.querySelector('header[data-window-drag]')
          if (header === null) {
            setRect(null)
            return
          }
          let utilities = null
          let titleRow = null
          if (anchor !== null) {
            // Slot renderers wrap occupants in zero-size elements. The first
            // laid-out ancestor is the native utilities group; the next one is
            // its title row.
            let node = anchor.parentElement
            while (node !== null && node !== header) {
              const box = node.getBoundingClientRect()
              if (box.width > 0 && box.height > 0) {
                if (utilities === null) utilities = node
                else { titleRow = node; break }
              }
              node = node.parentElement
            }
          } else {
            // Blank new-Session hero hides session utilities. Keep the strip
            // visible over the widest laid-out row inside the resident header.
            const headerBox = header.getBoundingClientRect()
            let widest = 0
            for (const node of header.querySelectorAll('div')) {
              const box = node.getBoundingClientRect()
              if (box.width >= headerBox.width * 0.5 && box.height >= 20 && box.height <= 60 && box.width > widest) {
                widest = box.width
                titleRow = node
              }
            }
          }
          if (titleRow === null) {
            setRect(null)
            return
          }
          if (observer !== null) {
            if (observedHeader !== header) { if (observedHeader !== null) observer.unobserve(observedHeader); observer.observe(header); observedHeader = header }
            if (observedTitleRow !== titleRow) { if (observedTitleRow !== null) observer.unobserve(observedTitleRow); observer.observe(titleRow); observedTitleRow = titleRow }
            if (observedUtilities !== utilities) { if (observedUtilities !== null) observer.unobserve(observedUtilities); if (utilities !== null) observer.observe(utilities); observedUtilities = utilities }
          }
          const tr = titleRow.getBoundingClientRect()
          const ur = utilities?.getBoundingClientRect() ?? null
          const left = Math.round(tr.left)
          const right = ur !== null ? Math.round(ur.left - 8) : Math.round(tr.right - 8)
          const height = Math.max(28, Math.round(tr.height))
          const top = Math.round(tr.top + (tr.height - height) / 2)
          if (right - left < 130) {
            setRect(null)
            return
          }
          setRect(prev => prev !== null && prev.left === left && prev.top === top && prev.width === right - left && prev.height === height
            ? prev : { left, top, width: right - left, height })
        }
        function schedule() {
          cancelAnimationFrame(frame)
          frame = requestAnimationFrame(measure)
        }
        measure()
        schedule()
        window.addEventListener('resize', schedule)
        return () => {
          cancelAnimationFrame(frame)
          window.removeEventListener('resize', schedule)
          observer?.disconnect()
        }
      }, [hasTabs, activeId, activeBlank, conversationVisible])

      const titleOf = row => {
        const title = typeof row?.title === 'string' ? row.title.trim() : ''
        if (title.length > 0) return title
        return t('newSession')
      }
      const visibleIds = order.filter(id => !minimized.has(id) && byId[id] !== undefined)
      const visibleKey = visibleIds.join('\u0000')
      // @dxy修改 2026-12-24: 收纳只列横向放不下的可见页签；最小化到后台的页签留在工作区树恢复
      const hiddenIds = overflowIds.filter(id => byId[id] !== undefined && !minimized.has(id))
      const hiddenKey = hiddenIds.join('\u0000')

      // Only tabs currently clipped by the fixed-width strip belong in the
      // overflow dropdown. Recompute after scrolling, resizing, or reordering.
      useEffect(() => {
        const strip = stripRef.current
        // @dxy修改 2026-12-21: 隐藏时清空溢出状态；返回会话后重新观察页签条
        if (!strip || !conversationVisible) {
          setOverflowIds(prev => prev.length === 0 ? prev : [])
          return undefined
        }
        let frame = 0
        const measureOverflow = () => {
          const viewport = strip.getBoundingClientRect()
          const next = []
          for (const tab of strip.querySelectorAll('[data-wt-tab-id]')) {
            const box = tab.getBoundingClientRect()
            if (box.right > viewport.right + 0.5 || box.left < viewport.left - 0.5) {
              const id = tab.getAttribute('data-wt-tab-id')
              if (id !== null) next.push(id)
            }
          }
          setOverflowIds(prev => prev.length === next.length && prev.every((id, index) => id === next[index]) ? prev : next)
        }
        const schedule = () => {
          cancelAnimationFrame(frame)
          frame = requestAnimationFrame(measureOverflow)
        }
        schedule()
        strip.addEventListener('scroll', schedule, { passive: true })
        window.addEventListener('resize', schedule)
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
        observer?.observe(strip)
        return () => {
          cancelAnimationFrame(frame)
          strip.removeEventListener('scroll', schedule)
          window.removeEventListener('resize', schedule)
          observer?.disconnect()
        }
      }, [visibleKey, rect?.left, rect?.width, conversationVisible])
      useEffect(() => {
        if (hiddenIds.length === 0 && restoreOpen) closeRestore()
      }, [hiddenKey, restoreOpen, closeRestore])

      const switchTab = id => {
        if (id === activeId) return
        try { host.openSession(id) } catch (error) { console.error('[workspace-tree] switch tab failed', error) }
      }
      const minimizeTab = (id, event) => {
        event?.preventDefault?.()
        event?.stopPropagation?.()
        setMenu(null)
        closeRestore()
        const nextMinimized = new Set(minimized)
        nextMinimized.add(id)
        setMinimized(nextMinimized)
        const hasVisible = order.some(candidate => candidate !== id && !nextMinimized.has(candidate) && byId[candidate] !== undefined)
        if (!hasVisible) persistClosedAll(true)
        if (id !== activeId) return
        const index = order.indexOf(id)
        let next = null
        for (let step = 1; step < order.length; step++) {
          const candidate = order[(index + step) % order.length]
          if (candidate !== id && !nextMinimized.has(candidate) && byId[candidate] !== undefined) { next = candidate; break }
        }
        try {
          if (next !== null) host.openSession(next)
          else host.clearSession()
        } catch (error) { console.error('[workspace-tree] minimize tab failed', error) }
      }
      const restoreTab = id => {
        setMinimized(prev => {
          if (!prev.has(id)) return prev
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        closeRestore()
        if (id !== activeId) switchTab(id)
      }
      // Closing a tab only drops its workspace-tree tab record. DSH sessions,
      // history and running agents remain intact and can be reopened from the tree.
      const closeOtherTabs = id => {
        if (byId[id] === undefined) return
        closeRestore()
        setMenu(null)
        setOrder(prev => prev.filter(item => item === id))
        setMinimized(prev => {
          if (!prev.has(id)) return prev
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        persistClosedAll(false)
        if (id !== activeId) {
          try { host.openSession(id) } catch (error) { console.error('[workspace-tree] activate retained tab failed', error) }
        }
      }
      const closeAllTabs = () => {
        closeRestore()
        setMenu(null)
        setOrder([])
        setMinimized(new Set())
        persistClosedAll(true)
        try { host.clearSession() } catch (error) { console.error('[workspace-tree] close all tabs failed', error) }
      }
      const moveTab = (id, mode) => {
        setOrder(prev => {
          const visible = prev.filter(item => !minimized.has(item))
          const from = visible.indexOf(id)
          if (from < 0) return prev
          if (mode === 'first') {
            if (from === 0) return prev
            visible.unshift(...visible.splice(from, 1))
          } else if (mode === 'last') {
            if (from === visible.length - 1) return prev
            visible.push(...visible.splice(from, 1))
          } else {
            const to = from + mode
            if (to < 0 || to >= visible.length) return prev
            const swapped = visible[from]
            visible[from] = visible[to]
            visible[to] = swapped
          }
          let index = 0
          return prev.map(item => minimized.has(item) ? item : visible[index++])
        })
        setMenu(null)
      }
      useEffect(() => {
        const handleTabMenu = event => {
          const detail = event?.detail ?? {}
          const id = detail.payload?.id
          if (typeof id !== 'string') return
          if (!['rename-session', 'tab-first', 'tab-left', 'tab-right', 'tab-last', 'tab-close-others', 'tab-close-all'].includes(detail.action)) return
          // @dxy修改 2026-12-21: 原生菜单动作已选中，收起为它保持挂载的可见折叠框
          closeRestore()
          if (detail.action === 'rename-session') return
          if (detail.action === 'tab-first') moveTab(id, 'first')
          else if (detail.action === 'tab-left') moveTab(id, -1)
          else if (detail.action === 'tab-right') moveTab(id, 1)
          else if (detail.action === 'tab-last') moveTab(id, 'last')
          else if (detail.action === 'tab-close-others') closeOtherTabs(id)
          else if (detail.action === 'tab-close-all') closeAllTabs()
        }
        window.addEventListener('workspace-tree:menu-action', handleTabMenu)
        return () => window.removeEventListener('workspace-tree:menu-action', handleTabMenu)
      })
      const openTabMenu = (event, id) => {
        event.preventDefault()
        event.stopPropagation()
        // @dxy修改 2026-12-21: 折叠框内右键不能立刻卸载触发器，否则 DSH 原生菜单会因焦点锚点消失而秒关
        const fromRestore = event.currentTarget instanceof Element && event.currentTarget.closest('.wt-tabs-restore') !== null
        if (fromRestore) setRestoreKeptForMenu(true)
        else closeRestore()
        setMenu(null)
        const index = visibleIds.indexOf(id)
        const currentTitle = typeof byId[id]?.title === 'string' ? byId[id].title.trim() : ''
        const totalTabs = order.filter(item => byId[item] !== undefined).length
        host.openMenu({ kind: 'workspaceTree.tab', value: { id, currentTitle, canLeft: index > 0, canRight: index >= 0 && index < visibleIds.length - 1, canCloseOthers: totalTabs > 1, canCloseAll: totalTabs > 0 } }, { x: event.clientX, y: event.clientY })
      }
      const toggleRestore = event => {
        const hiddenCount = hiddenIds.length
        if (hiddenCount === 0) return
        if (restoreOpen) { closeRestore(); return }
        const box = event.currentTarget.getBoundingClientRect()
        setRestorePos({ left: Math.max(8, Math.min(box.right - 264, window.innerWidth - 272)), top: Math.min(box.bottom + 6, Math.max(8, window.innerHeight - 130)) })
        setMenu(null)
        setRestoreKeptForMenu(false)
        setRestoreOpen(true)
      }

      // @dxy修改 2026-12-21: 页签浮层只在 DSH 当前主视图确为会话时渲染，不按插件名逐个判断
      if (!hasTabs || visibleIds.length === 0 || !conversationVisible) return null
      const style = rect === null
        ? { left: '0px', top: '0px', width: '0px', height: '0px', visibility: 'hidden' }
        : { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` }
      const menuIndex = menu === null ? -1 : visibleIds.indexOf(menu.id)
      const hiddenRunning = hiddenIds.some(id => byId[id].running === true)
      return h(Fragment, null,
        h('style', null, CSS),
        h('div', {
          ref: barRef, className: 'wt-tabs', style, role: 'tablist', 'aria-label': t('tabsAria'),
          onContextMenu: event => event.preventDefault(),
        },
          h('div', {
            ref: stripRef, className: 'wt-tabs-strip',
            onWheel: event => { if (event.deltaY !== 0) event.currentTarget.scrollLeft += event.deltaY },
          }, visibleIds.map(id => {
            const row = byId[id]
            const title = titleOf(row)
            const mode = modeInfo(row.projectionValues?.agentPreset ?? row.agentPreset)
            const active = id === activeId
            const running = row.running === true
            const stateLabel = running ? (active ? t('tabRunning') : t('tabBackgroundRunning')) : mode.title
            const focusedActive = active && windowFocused
            return h('div', {
              key: 'wt-tab:' + id, role: 'tab', tabIndex: 0, 'aria-selected': active,
              'data-wt-tab-id': id, 'data-wt-tab-active': active ? 'true' : undefined,
              className: 'wt-tab' + (active ? ' wt-tab-active' : '') + (focusedActive ? ' wt-tab-active-focused' : ''), title: `${title} (${stateLabel})`,
              onClick: () => { setMenu(null); closeRestore(); switchTab(id) },
              onKeyDown: event => {
                if (event.target !== event.currentTarget) return
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); switchTab(id) }
              },
              onContextMenu: event => openTabMenu(event, id),
            },
            h('span', { className: 'wt-tab-title' }, title),
            h('span', { className: 'wt-tab-mode' + (running ? ' wt-tab-mode-running' : ''), title: running ? stateLabel : undefined }, mode.label),
            h('button', {
              type: 'button', className: 'wt-tab-x', title: t('tabMinimize'), 'aria-label': `${t('tabMinimize')} ${title}`,
              onClick: event => minimizeTab(id, event),
            }, '×'))
          })),
          hiddenIds.length === 0 ? null : h('button', {
            type: 'button', className: 'wt-tabs-more' + (hiddenRunning ? ' wt-tabs-more-running' : ''), 'aria-expanded': restoreOpen, 'aria-label': hiddenRunning ? `${t('tabList')} · ${t('tabHiddenRunning')}` : t('tabList'), title: hiddenRunning ? `${t('tabList')} · ${t('tabHiddenRunning')}` : t('tabList'),
            onClick: toggleRestore,
          }, h(Icon, { name: 'chevron-down', size: 13 }))),
        menu === null || byId[menu.id] === undefined ? null : h('div', {
          className: 'wt-menu wt-tabs-menu', role: 'menu', style: { left: `${menu.left}px`, top: `${menu.top}px` },
        },
        h('button', {
          type: 'button', role: 'menuitem', className: 'wt-menu-item', disabled: menuIndex <= 0,
          onClick: () => moveTab(menu.id, 'first'),
        }, '⇤ ', t('tabMoveFirst')),
        h('button', {
          type: 'button', role: 'menuitem', className: 'wt-menu-item', disabled: menuIndex <= 0,
          onClick: () => moveTab(menu.id, -1),
        }, '← ', t('tabMoveLeft')),
        h('button', {
          type: 'button', role: 'menuitem', className: 'wt-menu-item', disabled: menuIndex < 0 || menuIndex >= visibleIds.length - 1,
          onClick: () => moveTab(menu.id, 1),
        }, '→ ', t('tabMoveRight')),
        h('button', {
          type: 'button', role: 'menuitem', className: 'wt-menu-item', disabled: menuIndex < 0 || menuIndex >= visibleIds.length - 1,
          onClick: () => moveTab(menu.id, 'last'),
        }, '⇥ ', t('tabMoveLast'))),
        // @dxy修改 2026-12-21: 移除旧版的 visibility:hidden / aria-hidden，折叠框在原生菜单旁边保持可见
        restoreOpen && hiddenIds.length > 0 ? h('div', { className: 'wt-tabs-restore', style: { left: `${restorePos.left}px`, top: `${restorePos.top}px` }, role: 'dialog', 'aria-label': t('tabRestoreTitle') },
          h('div', { className: 'wt-tabs-restore-head' }, t('tabRestoreTitle')),
          h('div', { className: 'wt-tabs-restore-list' }, hiddenIds.map(id => {
            const row = byId[id]
            if (row === undefined) return null
            const title = titleOf(row)
            const mode = modeInfo(row.projectionValues?.agentPreset ?? row.agentPreset)
            const active = id === activeId
            const running = row.running === true
            const stateLabel = running ? (active ? t('tabRunning') : t('tabBackgroundRunning')) : mode.title
            return h('button', {
              key: 'wt-overflow:' + id, type: 'button', title: `${title} (${stateLabel})`, 'aria-current': active ? 'true' : undefined,
              className: 'wt-tab-restore-row' + (active ? ' wt-tab-restore-active' : ''),
              onClick: () => restoreTab(id),
              onContextMenu: event => openTabMenu(event, id),
            },
            h('span', { className: 'wt-tab-restore-title' }, title),
            h('span', { className: 'wt-tab-mode' + (running ? ' wt-tab-mode-running' : ''), title: running ? stateLabel : undefined }, mode.label))
          }))) : null)
    }

    function DirectoryPicker({ roots, title, warning, currentDirectory = '', t, onPick, onClose }) {
      const [query, setQuery] = useState('')
      const [expanded, setExpanded] = useState({})
      const [entries, setEntries] = useState({})
      const [errors, setErrors] = useState({})
      const [selected, setSelected] = useState('')
      const [results, setResults] = useState(null)
      const [searching, setSearching] = useState(false)
      const cache = useRef(new Map())
      const rootKey = roots.join('\u0000')
      const isCurrentDirectory = directoryPath => typeof currentDirectory === 'string' && currentDirectory.length > 0 && normPath(directoryPath) === normPath(currentDirectory)
      const readDir = async parent => {
        if (cache.current.has(parent)) return cache.current.get(parent)
        const data = await api.dir(parent)
        const dirs = (data.entries ?? []).filter(entry => entry.type === 'dir')
        cache.current.set(parent, dirs)
        return dirs
      }
      const load = async parent => {
        try { const dirs = await readDir(parent); setEntries(prev => ({ ...prev, [parent]: dirs })); setErrors(prev => { if (prev[parent] === undefined) return prev; const next = { ...prev }; delete next[parent]; return next }) }
        catch (error) { setErrors(prev => ({ ...prev, [parent]: messageOf(error) })) }
      }
      const toggle = parent => {
        const opening = expanded[parent] !== true
        setExpanded(prev => ({ ...prev, [parent]: opening }))
        if (opening && entries[parent] === undefined) void load(parent)
      }
      const selectAndExpand = parent => {
        if (!isCurrentDirectory(parent)) setSelected(parent)
        if (expanded[parent] === true) return
        setExpanded(prev => ({ ...prev, [parent]: true }))
        if (entries[parent] === undefined) void load(parent)
      }
      useEffect(() => {
        const paths = Object.keys(expanded).filter(parent => expanded[parent] === true)
        if (paths.length === 0) return
        let alive = true
        const timer = setInterval(async () => {
          const next = {}
          let changed = false
          await Promise.all(paths.map(async parent => { try { const dirs = await api.dir(parent).then(data => (data.entries ?? []).filter(entry => entry.type === 'dir')); cache.current.set(parent, dirs); next[parent] = dirs; if (JSON.stringify(dirs) !== JSON.stringify(entries[parent])) changed = true } catch { /* temporary I/O race */ } }))
          if (alive && changed) setEntries(prev => ({ ...prev, ...next }))
        }, 1800)
        return () => { alive = false; clearInterval(timer) }
      }, [expanded, entries])
      useEffect(() => {
        const q = query.trim().toLowerCase()
        if (q.length === 0) { setResults(null); setSearching(false); return }
        let cancelled = false
        setSearching(true)
        const timer = setTimeout(async () => {
          const queue = [...roots]
          const found = []
          let scanned = 0
          try {
            while (queue.length > 0 && found.length < 100 && scanned < 1200 && !cancelled) {
              const batch = queue.splice(0, 8)
              const lists = await Promise.all(batch.map(readDir))
              for (let i = 0; i < batch.length; i++) {
                scanned += 1
                for (const entry of lists[i]) {
                  if (entry.name.toLowerCase().includes(q)) found.push(entry.path)
                  queue.push(entry.path)
                }
              }
            }
          } catch (error) { if (!cancelled) setErrors({ search: messageOf(error) }) }
          if (!cancelled) { setResults(found); setSearching(false) }
        }, 280)
        return () => { cancelled = true; clearTimeout(timer) }
      }, [query, rootKey])
      const row = (parent, depth) => {
        const open = expanded[parent] === true
        const list = entries[parent]
        const name = parent.split(/[\\/]/).filter(Boolean).pop() || parent
        const current = isCurrentDirectory(parent)
        return h('div', { key: parent, className: 'wt-picker-node' },
          h('div', { className: 'wt-picker-row', style: { paddingLeft: `${depth * 16}px` } },
            h('label', { className: 'wt-picker-check' + (current ? ' wt-picker-check-disabled' : ''), title: current ? t('pickerCurrentDirectory') : t('pickerSelect') },
              h('input', { type: 'checkbox', checked: selected === parent, disabled: current, 'aria-label': `${current ? t('pickerCurrentDirectory') : t('pickerSelect')} ${name}`, onChange: () => { if (!current) setSelected(parent) } }),
              h('span', { className: 'wt-picker-check-box', 'aria-hidden': 'true' })),
            h('button', { type: 'button', className: 'wt-picker-toggle', 'aria-label': open ? t('pickerClose') : t('pickerExpand'), title: open ? t('pickerClose') : t('pickerExpand'), onClick: () => toggle(parent) }, open ? '▾' : '▸'),
            h('button', { type: 'button', className: 'wt-picker-name' + (selected === parent ? ' wt-picker-selected' : '') + (current ? ' wt-picker-current' : ''), 'aria-current': selected === parent ? 'true' : undefined, onClick: () => selectAndExpand(parent) }, name)),
          open ? errors[parent] ? h('div', { className: 'wt-message wt-message-error', style: { paddingLeft: `${depth * 16 + 34}px` } }, errors[parent]) : !list ? h('div', { className: 'wt-message', style: { paddingLeft: `${depth * 16 + 34}px` } }, t('loadingDir')) : list.length === 0 ? h('div', { className: 'wt-message', style: { paddingLeft: `${depth * 16 + 34}px` } }, t('emptyDir')) : list.map(entry => row(entry.path, depth + 1)) : null)
      }
      const searchRows = () => {
        if (searching) return h('div', { className: 'wt-message' }, t('pickerSearching'))
        if (results === null) return null
        if (errors.search) return h('div', { className: 'wt-message wt-message-error' }, errors.search)
        if (results.length === 0) return h('div', { className: 'wt-message' }, t('pickerEmpty'))
        return results.map(path => {
          const current = isCurrentDirectory(path)
          return h('div', { key: 'result:' + path, className: 'wt-picker-row' },
            h('label', { className: 'wt-picker-check' + (current ? ' wt-picker-check-disabled' : ''), title: current ? t('pickerCurrentDirectory') : t('pickerSelect') },
              h('input', { type: 'checkbox', checked: selected === path, disabled: current, 'aria-label': `${current ? t('pickerCurrentDirectory') : t('pickerSelect')} ${path}`, onChange: () => { if (!current) setSelected(path) } }),
              h('span', { className: 'wt-picker-check-box', 'aria-hidden': 'true' })),
            h('button', { type: 'button', className: 'wt-picker-result' + (selected === path ? ' wt-picker-selected' : '') + (current ? ' wt-picker-current' : ''), onClick: () => { if (!current) setSelected(path) }, onDoubleClick: () => { if (!current) onPick(path) } }, path))
        })
      }
      return h('div', { className: 'wt-overlay', role: 'presentation', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('div', { className: 'wt-dialog wt-picker', role: 'dialog', 'aria-modal': true, 'aria-label': title },
          h('style', null, '.wt-picker{width:min(620px,92vw);max-height:86vh;overflow:hidden;display:flex;flex-direction:column}.wt-picker-tree{overflow:auto;min-height:120px;max-height:46vh;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:6px;background:var(--dsw-alias-bg-base)}.wt-picker-row{display:flex;align-items:center;gap:2px;min-height:28px}.wt-picker-check{position:relative;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;margin:0 4px 0 0;flex:none;cursor:pointer}.wt-picker-check input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:inherit}.wt-picker-check-box{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;box-sizing:border-box;border:1.5px solid var(--dsw-alias-border-l2);border-radius:4px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-bg-base);transition:border-color .14s ease,background-color .14s ease,box-shadow .14s ease}.wt-picker-check:hover input:not(:disabled)+.wt-picker-check-box{border-color:var(--dsw-alias-state-business-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary) 13%,transparent)}.wt-picker-check input:focus-visible+.wt-picker-check-box{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}.wt-picker-check input:checked+.wt-picker-check-box{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-label-primary)}.wt-picker-check-box::after{content:\'\';width:8px;height:4px;border:solid currentColor;border-width:0 0 2px 2px;transform:rotate(-45deg) translate(1px,-1px);opacity:0}.wt-picker-check input:checked+.wt-picker-check-box::after{opacity:1}.wt-picker-check-disabled{cursor:not-allowed}.wt-picker-check input:disabled+.wt-picker-check-box{border-style:dashed;border-color:var(--dsw-alias-border-l2);background:transparent;opacity:.42;box-shadow:none}.wt-picker-current{color:var(--dsw-alias-label-secondary)}.wt-picker-toggle{padding:2px 6px;background:transparent;border:0;color:var(--dsw-alias-label-secondary);cursor:pointer}.wt-picker-name,.wt-picker-result{display:block;width:100%;padding:5px 7px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wt-picker-name{width:auto;flex:1}.wt-picker-result{width:auto;flex:1;min-width:0}.wt-picker-name:hover,.wt-picker-result:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}.wt-picker-selected{background:var(--dsw-alias-interactive-bg-selected,var(--dsw-alias-bg-layer-2))}'),
          h('h3', { className: 'wt-dialog-title' }, title),
          h('p', { className: 'wt-message' }, warning),
          h('input', { className: 'wt-input', type: 'search', placeholder: t('pickerSearch'), 'aria-label': t('pickerSearch'), value: query, onChange: event => setQuery(event.target.value), autoFocus: true }),
          h('div', { className: 'wt-picker-tree' },
            query.trim().length > 0 ? h('div', null, searchRows()) : roots.map(root => row(root, 0))),
          h('div', { className: 'wt-dialog-actions' },
            h('button', { type: 'button', className: 'wt-btn', onClick: onClose }, t('pickerCancel')),
            h('button', { type: 'button', className: 'wt-btn wt-btn-primary', disabled: selected.length === 0, onClick: () => onPick(selected) }, t('pickerSelect')))))
    }

    function Page(props) {
      const host = props.host
      const t = host.t
      const [state, setState] = useState({ workspaces: [], sessions: [] })
      const [entries, setEntries] = useState({})
      const [dirErrors, setDirErrors] = useState({})
      const [expandedProjects, setExpandedProjects] = useState({})
      const [expandedDirs, setExpandedDirs] = useState({})
      const [tick, setTick] = useState(0)
      const [loading, setLoading] = useState(true)
      const [fatal, setFatal] = useState(null)
      const [notice, setNotice] = useState(null)
      const [menu, setMenu] = useState(null)
      const [popover, setPopover] = useState(null)
      // @dxy 2026-12-21: 实时会话快照用于识别主会话窗口当前显示的会话，不依赖500ms状态轮询
      const [sessionSnapshot, setSessionSnapshot] = useState(() => host.getSnapshot())
      // @dxy修改 2026-12-21: 旧版遍历 retainedBy 取第一个；改用 DSH 官方当前会话绑定，页签切换后灰底同步而不滚动
      const [currentSessionId, setCurrentSessionId] = useState(() => host.getCurrentSessionId())
      const [nativeMenuOpen, setNativeMenuOpen] = useState(false)
      const menuWasOpen = useRef(false)
      const nativeMenuOpenRef = useRef(false)
      nativeMenuOpenRef.current = nativeMenuOpen
      const [dialog, setDialog] = useState(null)
      const [picker, setPicker] = useState(null)
      const [actionBusy, setActionBusy] = useState(false)
      const [refreshing, setRefreshing] = useState(false)
      const [refreshCompleted, setRefreshCompleted] = useState(false)
      const [showArchived, setShowArchived] = useState(false)
      const dirCacheRef = useRef(new Map())
      const dirErrorCacheRef = useRef(new Map())
      const inflightDirsRef = useRef(new Set())
      const expandedDirsRef = useRef(expandedDirs)
      expandedDirsRef.current = expandedDirs
      const didAutoExpand = useRef(false)
      const hideTimer = useRef(null)
      const noticeTimer = useRef(null)
      const refreshResetTimer = useRef(null)
      const menuRef = useRef(null)
      const rootRef = useRef(null)
      const dialogInputRef = useRef(null)
      const popoverRef = useRef(null)

      const notify = useCallback((text, kind = 'ok') => {
        // Successful operations are silent: inserted notice rows changed the
        // scroll area height and made the whole workspace tree jump. Keep
        // error feedback, but never render success toasts in the layout.
        if (kind !== 'error') return
        setNotice({ text, kind })
        if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
        noticeTimer.current = setTimeout(() => { setNotice(null); noticeTimer.current = null }, 6500)
      }, [])
      useEffect(() => {
        const sync = () => setNativeMenuOpen(host.hasOpenMenu())
        sync()
        const dispose = host.subscribeMenu(sync)
        return typeof dispose === 'function' ? dispose : undefined
      }, [host])
      // @dxy 2026-12-21: 跟随 DSH 会话快照，切换会话或重命名后立即刷新当前目录高亮
      useEffect(() => {
        let alive = true
        const sync = () => { if (alive) setSessionSnapshot(host.getSnapshot()) }
        sync()
        const dispose = host.subscribe(sync)
        return () => { alive = false; if (typeof dispose === 'function') dispose() }
      }, [host])
      // @dxy 2026-12-21: uiSession 当前绑定变化即切换了显示的会话；只重算高亮目录，不展开、不滚动
      useEffect(() => {
        let alive = true
        const sync = () => { if (alive) setCurrentSessionId(host.getCurrentSessionId()) }
        sync()
        const dispose = host.subscribeCurrentSession(sync)
        return () => { alive = false; if (typeof dispose === 'function') dispose() }
      }, [host])
      useEffect(() => {
        if (nativeMenuOpen) { menuWasOpen.current = true; clearHideTimer() }
        else if (menuWasOpen.current) { menuWasOpen.current = false; scheduleHide() }
      }, [nativeMenuOpen])
      useEffect(() => () => {
        if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
        if (hideTimer.current !== null) clearTimeout(hideTimer.current)
        if (refreshResetTimer.current !== null) clearTimeout(refreshResetTimer.current)
      }, [])
      useEffect(() => {
        const onNativeMenuAction = event => {
          const detail = event?.detail ?? {}
          const action = detail.action
          const p = detail.payload ?? {}
          if (action === 'new-session') { setPopover(null); void createSession(p.path); return }
          if (action === 'rename-session') {
            const listed = (state.sessions ?? []).find(session => session.id === p.id)
            const currentTitle = typeof p.currentTitle === 'string' ? p.currentTitle : typeof listed?.title === 'string' ? listed.title.trim() : ''
            setPopover(null)
            setDialog({ kind: 'renameSession', id: p.id, value: currentTitle })
            return
          }
          if (action === 'new-folder') { setDialog({ kind: 'newFolder', parent: p.path, value: '' }); return }
          if (action === 'delete-folder') { void deleteFolder(p.path, false); return }
          if (action === 'open-folder') { void openFolder(p.path); return }
          if (action === 'change-workspace') {
            const target = (state.workspaces ?? []).find(workspace => workspace.id !== p.binding?.workspaceId)
            if (target === undefined) notify(t('noTargetWorkspace'), 'error')
            else setDialog({ kind: 'moveWorkspace', fromId: p.binding.workspaceId, path: p.path, value: target.id })
            return
          }
          if (action === 'relocate-directory') { void relocateDirectory(p.binding.workspaceId, p.path); return }
          if (action === 'unbind-directory') { void unbindDirectory(p.binding.workspaceId, p.path); return }
          if (action === 'bind-folder') { void bindPendingWorkspace({ id: p.id, title: p.title }); return }
          if (action === 'rename-workspace') { setDialog({ kind: 'renameWorkspace', id: p.id, value: p.title }); return }
          if (action === 'purge-workspace') { void purgeWorkspace({ id: p.id, title: p.title, directories: p.directories ?? [] }); return }
          if (action === 'remove-workspace') { void removeWorkspace({ id: p.id, title: p.title, directories: p.directories ?? [] }); return }
          if (action === 'copy-session-id') { void copySessionId(p.id); return }
          if (action === 'copy-directory-path') { void copyDirectoryPath(p.path); return }
          if (action === 'copy-file-path') { void copyFilePath(p.path); return }
          if (action === 'open-file-folder') { void openFileFolder(p.path); return }
          if (action === 'change-session-directory') {
            const listed = (state.sessions ?? []).find(session => session.id === p.id)
            if (listed !== undefined) startSessionRelocation(listed)
            return
          }
          if (action === 'toggle-archive-session') { void toggleArchiveSession({ id: p.id, archived: p.archived === true }); return }
          if (action === 'delete-session') { void deleteSession(p.id) }
        }
        window.addEventListener('workspace-tree:menu-action', onNativeMenuAction)
        return () => window.removeEventListener('workspace-tree:menu-action', onNativeMenuAction)
      })
      // The host sidebar is itself scrollable. Constrain our root to the space
      // left below the native navigation so only .wt-scroll handles wheel input.
      useLayoutEffect(() => {
        const element = rootRef.current
        if (element === null) return undefined
        let scroller = element.parentElement
        while (scroller !== null) {
          const style = window.getComputedStyle(scroller)
          if (/(auto|scroll|overlay)/.test(style.overflowY)) break
          scroller = scroller.parentElement
        }
        const measure = () => {
          const rect = element.getBoundingClientRect()
          let available
          if (scroller !== null) {
            const outerRect = scroller.getBoundingClientRect()
            const offsetInScroller = rect.top - outerRect.top + scroller.scrollTop
            available = scroller.clientHeight - offsetInScroller
          } else {
            available = window.innerHeight - rect.top
          }
          const height = Math.max(160, Math.floor(available))
          element.style.height = height + 'px'
          element.style.maxHeight = height + 'px'
          if (scroller !== null && scroller.scrollTop > 0) scroller.scrollTop = 0
        }
        const frame = requestAnimationFrame(measure)
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
        if (observer !== null) {
          observer.observe(scroller ?? document.documentElement)
          if (element.parentElement !== null) observer.observe(element.parentElement)
        }
        window.addEventListener('resize', measure)
        return () => {
          cancelAnimationFrame(frame)
          if (observer !== null) observer.disconnect()
          window.removeEventListener('resize', measure)
        }
      }, [])
      useEffect(() => {
        const timer = setInterval(() => setTick(value => value + 1), 500)
        return () => clearInterval(timer)
      }, [])
      useEffect(() => {
        let cancelled = false
        async function refresh() {
          try {
            const next = await api.state()
            if (cancelled) return
            setState(next)
            setFatal(null)
            const nextWorkspaces = Array.isArray(next.workspaces) ? next.workspaces : []
            if (!didAutoExpand.current && nextWorkspaces.length > 0) {
              didAutoExpand.current = true
              const first = nextWorkspaces[0]
              setExpandedProjects(prev => Object.keys(prev).length > 0 ? prev : { [first.id]: true })
              setExpandedDirs(prev => {
                const expanded = { ...prev }
                for (const directory of first.directories) expanded[directory.path] = true
                return expanded
              })
            }
            // Prefetch every bound workspace root even while collapsed. Opening
            // a workspace then paints from cache immediately instead of waiting
            // for the next poll and showing a loading row.
            const paths = new Set(nextWorkspaces.flatMap(workspace => workspace.directories.map(directory => directory.path)))
            for (const [path, open] of Object.entries(expandedDirsRef.current)) {
              if (open === true) paths.add(path)
            }
            const results = await Promise.all([...paths].map(async dir => {
              try {
                const value = await api.dir(dir)
                return { dir, entries: value.entries, error: null }
              } catch (error) {
                return { dir, entries: null, error: messageOf(error) }
              }
            }))
            if (cancelled) return
            const cache = dirCacheRef.current
            const errors = dirErrorCacheRef.current
            for (const result of results) {
              if (result.error !== null) {
                errors.set(result.dir, result.error)
              } else {
                cache.set(result.dir, result.entries)
                errors.delete(result.dir)
              }
            }
            setEntries(Object.fromEntries(cache))
            setDirErrors(Object.fromEntries(errors))
            setLoading(false)
          } catch (error) {
            if (!cancelled) {
              setLoading(false)
              setFatal(messageOf(error))
            }
          }
        }
        void refresh()
        return () => { cancelled = true }
      }, [tick])
      useEffect(() => {
        if (menu === null) return undefined
        const close = event => {
          if (menuRef.current !== null && !menuRef.current.contains(event.target)) setMenu(null)
        }
        const closeOnBlur = () => setMenu(null)
        window.addEventListener('pointerdown', close, true)
        window.addEventListener('blur', closeOnBlur)
        return () => {
          window.removeEventListener('pointerdown', close, true)
          window.removeEventListener('blur', closeOnBlur)
        }
      }, [menu])
      useEffect(() => {
        if (popover === null || popover.pinned !== true) return undefined
        const close = event => {
          // Secondary-click opens the context menu beside the hover list; it
          // must not dismiss the very list the user is acting on.
          if (event.button !== undefined && event.button !== 0) return
          if (event.target?.closest?.('.wt-popover, .wt-count') === null) setPopover(null)
        }
        window.addEventListener('pointerdown', close, true)
        return () => window.removeEventListener('pointerdown', close, true)
      }, [popover])
      // Only select-all when a dialog opens or switches target. Depending on the
      // whole dialog object re-ran this on every keystroke, re-selecting all text
      // so the next character replaced the previous one.
      const dialogFocusKey = dialog === null ? null : `${dialog.kind}:${dialog.id ?? dialog.parent ?? ''}`
      useEffect(() => {
        if (dialogFocusKey === null) return undefined
        const frame = requestAnimationFrame(() => {
          try { dialogInputRef.current?.focus(); dialogInputRef.current?.select?.() } catch { /* optional */ }
        })
        return () => cancelAnimationFrame(frame)
      }, [dialogFocusKey])

      const sessionsFor = useCallback((folder, includeArchived = false) => {
        const wanted = normPath(folder)
        return state.sessions
          .filter(session => {
            const directory = sessionDirectory(session)
            return typeof directory === 'string' && normPath(directory) === wanted && (includeArchived || session.archived !== true)
          })
          .sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0))
      }, [state.sessions])
      const sessionsForWorkspace = useCallback((workspace, includeArchived = false) => {
        const unique = new Map()
        const roots = (workspace?.directories ?? []).map(directory => directory.path)
        for (const session of state.sessions) {
          const directory = sessionDirectory(session)
          if (typeof directory === 'string' && roots.some(root => isUnder(directory, root)) && (includeArchived || session.archived !== true)) unique.set(session.id, session)
        }
        return [...unique.values()].sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0))
      }, [state.sessions])
      // @dxy 2026-12-21: 当前主会话视图实际显示的会话才参与目录高亮与定位
      const retainedLiveRow = Object.values(sessionSnapshot?.byId ?? {}).find(row => (row.retainedBy?.mainView ?? 0) > 0)
      const activeSessionId = typeof currentSessionId === 'string' && currentSessionId.length > 0
        ? currentSessionId
        : retainedLiveRow === undefined ? null : retainedLiveRow.id ?? retainedLiveRow.sessionId ?? null
      const retainedActiveRow = retainedLiveRow !== undefined && (retainedLiveRow.id ?? retainedLiveRow.sessionId) === activeSessionId ? retainedLiveRow : undefined
      const activeLiveRow = activeSessionId === null ? undefined : sessionSnapshot?.byId?.[activeSessionId] ?? retainedActiveRow
      const activeListed = activeSessionId === null ? undefined : (state.sessions ?? []).find(session => session.id === activeSessionId)
      const conversationShown = (host.getPanelInfo?.()?.activePanelId ?? null) === null
      const activeDirectoryRaw = conversationShown && activeSessionId !== null ? sessionDirectory(activeListed ?? activeLiveRow ?? {}) : null
      const activeDirectory = typeof activeDirectoryRaw === 'string' && activeDirectoryRaw.length > 0 ? activeDirectoryRaw : null
      const activeDirectoryKey = activeDirectory === null ? null : normPath(activeDirectory)

      const refreshSoon = useCallback(() => setTick(value => value + 1), [])
      const refreshDirectoryNow = useCallback(async dir => {
        if (inflightDirsRef.current.has(dir)) return
        inflightDirsRef.current.add(dir)
        try {
          const value = await api.dir(dir)
          dirCacheRef.current.set(dir, value.entries)
          dirErrorCacheRef.current.delete(dir)
          setEntries(Object.fromEntries(dirCacheRef.current))
          setDirErrors(Object.fromEntries(dirErrorCacheRef.current))
        } catch (error) {
          dirErrorCacheRef.current.set(dir, messageOf(error))
          setDirErrors(Object.fromEntries(dirErrorCacheRef.current))
        } finally {
          inflightDirsRef.current.delete(dir)
        }
      }, [])
      const manualRefresh = useCallback(async () => {
        if (refreshing || refreshCompleted) return
        if (refreshResetTimer.current !== null) {
          clearTimeout(refreshResetTimer.current)
          refreshResetTimer.current = null
        }
        setRefreshCompleted(false)
        setRefreshing(true)
        let completed = false
        try {
          const next = await api.state()
          setState(next)
          setFatal(null)
          const paths = new Set((next.workspaces ?? []).flatMap(workspace => workspace.directories.map(directory => directory.path)))
          for (const [path, open] of Object.entries(expandedDirsRef.current)) {
            if (open === true) paths.add(path)
          }
          const results = await Promise.all([...paths].map(async dir => {
            try {
              return { dir, entries: (await api.dir(dir)).entries, error: null }
            } catch (error) {
              return { dir, entries: null, error: messageOf(error) }
            }
          }))
          const cache = new Map()
          const errors = new Map()
          for (const result of results) {
            if (result.error !== null) errors.set(result.dir, result.error)
            else cache.set(result.dir, result.entries)
          }
          dirCacheRef.current = cache
          dirErrorCacheRef.current = errors
          setEntries(Object.fromEntries(cache))
          setDirErrors(Object.fromEntries(errors))
          completed = true
        } catch (error) {
          notify(messageOf(error), 'error')
        } finally {
          setRefreshing(false)
          if (completed) {
            setRefreshCompleted(true)
            refreshResetTimer.current = setTimeout(() => {
              setRefreshCompleted(false)
              refreshResetTimer.current = null
            }, 2000)
          }
        }
      }, [refreshing, refreshCompleted, notify])
      // @dxy 2026-12-21: 定位到当前会话目录；按需展开项目与各级祖先目录，补读目录缓存后滚动到高亮行
      async function locateActiveDirectory() {
        if (activeDirectory === null) { notify(t('locateNoSession'), 'error'); return }
        let match = null
        for (const workspace of state.workspaces ?? []) {
          for (const directory of workspace.directories ?? []) {
            const chain = directoryPathChain(directory.path, activeDirectory)
            if (chain.length === 0) continue
            const rootLength = normPath(directory.path).length
            if (match === null || rootLength > match.rootLength) match = { workspaceId: workspace.id, chain, rootLength }
          }
        }
        if (match === null) { notify(t('locateUnbound'), 'error'); return }
        const ancestors = match.chain.slice(0, -1)
        setExpandedProjects(prev => ({ ...prev, [match.workspaceId]: true }))
        setExpandedDirs(prev => {
          const next = { ...prev }
          for (const path of ancestors) next[path] = true
          return next
        })
        await Promise.all(ancestors.map(path => refreshDirectoryNow(path)))
        let attempts = 0
        const reveal = () => {
          const row = rootRef.current?.querySelector?.('.wt-row.wt-active-dir')
          if (row) { row.scrollIntoView({ block: 'center', inline: 'nearest' }); return }
          if (attempts++ < 120) requestAnimationFrame(reveal)
          else notify(t('locateNotFound'), 'error')
        }
        requestAnimationFrame(reveal)
      }
      const clearHideTimer = useCallback(() => {
        if (hideTimer.current !== null) { clearTimeout(hideTimer.current); hideTimer.current = null }
      }, [])
      const scheduleHide = useCallback(() => {
        clearHideTimer()
        hideTimer.current = setTimeout(() => {
          hideTimer.current = null
          if (nativeMenuOpenRef.current) return
          setPopover(current => current?.pinned === true ? current : null)
        }, 200)
      }, [clearHideTimer])
      // @dxy修改 2026-12-21: 旧逻辑只在展开时记录一次视口坐标，目录滚动后弹框会远离计数；改为按真实计数元素实时定位
      const positionPopover = useCallback(anchor => {
        const rect = anchor.getBoundingClientRect()
        const box = popoverRef.current
        const viewportWidth = window.innerWidth || 1200
        const viewportHeight = window.innerHeight || 800
        const width = box?.offsetWidth || Math.min(284, viewportWidth - 24)
        const height = box?.offsetHeight || 0
        const margin = 8
        let left = rect.right + margin
        if (left + width > viewportWidth - margin) {
          const onLeft = rect.left - width - margin
          left = onLeft >= margin ? onLeft : Math.max(margin, viewportWidth - width - margin)
        }
        let top = rect.top - 4
        if (height > 0 && top + height > viewportHeight - margin) top = viewportHeight - margin - height
        return { left: Math.round(Math.max(margin, left)), top: Math.round(Math.max(margin, top)) }
      }, [])
      const showPopover = useCallback((event, path, title, pinned = false, workspaceId = null) => {
        if (nativeMenuOpenRef.current) return
        clearHideTimer()
        const anchor = event.currentTarget
        const position = positionPopover(anchor)
        setPopover({ path, title, anchor, left: position.left, top: position.top, pinned, workspaceId })
      }, [clearHideTimer, positionPopover])
      // @dxy 2026-12-21: 弹框显示期间跟随计数锚点，目录滚动、窗口缩放或列表高度变化后立即重算位置
      useLayoutEffect(() => {
        if (popover === null) return undefined
        const anchor = popover.anchor
        if (!(anchor instanceof Element)) return undefined
        let frame = 0
        const place = () => {
          if (!anchor.isConnected) {
            setPopover(current => current?.anchor === anchor ? null : current)
            return
          }
          const next = positionPopover(anchor)
          setPopover(current => current !== null && current.anchor === anchor && (current.left !== next.left || current.top !== next.top) ? { ...current, ...next } : current)
        }
        const schedule = () => {
          cancelAnimationFrame(frame)
          frame = requestAnimationFrame(place)
        }
        place()
        window.addEventListener('scroll', schedule, true)
        window.addEventListener('resize', schedule)
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
        observer?.observe(anchor)
        if (popoverRef.current !== null) observer?.observe(popoverRef.current)
        return () => {
          cancelAnimationFrame(frame)
          window.removeEventListener('scroll', schedule, true)
          window.removeEventListener('resize', schedule)
          observer?.disconnect()
        }
      }, [popover?.anchor, popover?.path, popover?.workspaceId, positionPopover])

      const sessionTitle = useCallback(session => {
        const title = typeof session.title === 'string' && session.title.trim().length > 0 ? session.title.trim() : t('newSession')
        return title
      }, [t])

      async function runAction(action, successMessage) {
        if (actionBusy) return false
        setActionBusy(true)
        try {
          await action()
          if (successMessage) notify(successMessage, 'ok')
          refreshSoon()
          return true
        } catch (error) {
          notify(messageOf(error), 'error')
          return false
        } finally {
          setActionBusy(false)
        }
      }

      async function addWorkspace() {
        if (actionBusy) return
        setDialog({ kind: 'createWorkspace', value: '' })
      }

      // The relocate picker must not be rooted at the workspace's own missing
      // folders: that made every candidate unreadable. Use DSH's native OS
      // directory picker, which can navigate to the real new location.
      async function relocateDirectory(workspaceId, oldRoot) {
        if (actionBusy) return
        let target
        try { target = await host.pickDirectory() } catch (error) { notify(messageOf(error), 'error'); return }
        if (typeof target !== 'string' || target.length === 0) return
        await runAction(async () => { await api.relocateWorkspace(workspaceId, oldRoot, target) }, null)
      }

      async function bindPendingWorkspace(workspace) {
        if (actionBusy) return
        await runAction(async () => {
          const dir = await host.pickDirectory()
          if (typeof dir !== 'string' || dir.length === 0) {
            notify(t('noticeBindCancelled'), 'ok')
            return
          }
          const result = await api.bindPendingWorkspace(workspace.id, dir)
          const project = result.workspace
          setExpandedProjects(prev => ({ ...prev, [project.id]: true }))
          setExpandedDirs(prev => ({ ...prev, [result.directory.path]: true }))
          void refreshDirectoryNow(result.directory.path)
          notify(t('noticeBound'), 'ok')
        }, null)
      }

      async function createSession(folderPath) {
        setPopover(null)
        await runAction(async () => {
          const result = await api.createSession(folderPath)
          try { host.openSession(result.sessionId) } catch (error) { notify(messageOf(error), 'error') }
        }, null)
      }

      async function deleteSession(sessionId) {
        setPopover(null)
        if (!window.confirm(t('confirmDeleteSession'))) return
        const deleted = await runAction(async () => {
          await api.deleteSession(sessionId)
        }, null)
        if (deleted) window.dispatchEvent(new CustomEvent('workspace-tree:session-deleted', { detail: { sessionId } }))
      }

      async function toggleArchiveSession(session) {
        setPopover(null)
        await runAction(async () => {
          if (session.archived === true) await host.unarchiveSession(session.id)
          else await host.archiveSession(session.id)
        }, t(session.archived === true ? 'noticeUnarchived' : 'noticeArchived'))
      }

      async function writeClipboard(text) {
        try {
          if (navigator.clipboard !== undefined && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(text)
            return
          }
        } catch {
          // Fall through to the DOM copy path when clipboard permission is unavailable.
        }
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        try {
          area.select()
          area.setSelectionRange(0, text.length)
          if (!document.execCommand('copy')) throw new Error('浏览器拒绝了复制')
        } finally {
          area.remove()
        }
      }

      async function copySessionId(sessionId) {
        setPopover(null)
        try {
          await writeClipboard(sessionId)
        } catch (error) {
          notify(`${t('copySessionIdFailed')}：${messageOf(error)}`, 'error')
        }
      }

      async function copyDirectoryPath(directoryPath) {
        try {
          await writeClipboard(directoryPath)
          notify(t('copiedDirectoryPath'), 'ok')
        } catch (error) {
          notify(`${t('copyDirectoryPathFailed')}：${messageOf(error)}`, 'error')
        }
      }

      async function copyFilePath(filePath) {
        try {
          await writeClipboard(filePath)
          notify(t('copiedFilePath'), 'ok')
        } catch (error) {
          notify(`${t('copyFilePathFailed')}：${messageOf(error)}`, 'error')
        }
      }

      async function unbindDirectory(workspaceId, directoryPath) {
        if (!window.confirm(t('confirmUnbindDirectory'))) return
        await runAction(async () => {
          await api.removeDirectory(workspaceId, directoryPath)
          const root = normPath(directoryPath)
          setExpandedDirs(prev => {
            const next = {}
            for (const [key, value] of Object.entries(prev)) {
              const normalized = normPath(key)
              if (normalized !== root && !normalized.startsWith(root + '\\')) next[key] = value
            }
            return next
          })
          for (const key of [...dirCacheRef.current.keys()]) {
            const normalized = normPath(key)
            if (normalized === root || normalized.startsWith(root + '\\')) dirCacheRef.current.delete(key)
          }
          setEntries(Object.fromEntries(dirCacheRef.current))
        }, t('noticeDirectoryUnbound'))
      }

      async function deleteFolder(folderPath, isRoot) {
        if (isRoot) return
        if (!window.confirm(t('confirmDeleteFolder'))) return
        await runAction(async () => {
          await api.deleteFolder(folderPath)
          const root = normPath(folderPath)
          for (const key of [...dirCacheRef.current.keys()]) {
            const normalized = normPath(key)
            if (normalized === root || normalized.startsWith(root + '\\')) dirCacheRef.current.delete(key)
          }
          setEntries(Object.fromEntries(dirCacheRef.current))
          setExpandedDirs(prev => {
            if (prev[folderPath] === undefined) return prev
            const next = { ...prev }
            delete next[folderPath]
            return next
          })
        }, t('noticeFolderDeleted'))
      }

      async function openFolder(folderPath) {
        await runAction(() => api.openFolder(folderPath), null)
      }

      async function openFileFolder(filePath) {
        await runAction(() => api.openFileFolder(filePath), null)
      }

      async function removeWorkspace(project) {
        if (!window.confirm(t('confirmRemoveWorkspace'))) return
        await runAction(async () => {
          await api.removeWorkspace(project.id)
          setExpandedProjects(prev => {
            const next = { ...prev }
            delete next[project.id]
            return next
          })
          setExpandedDirs(prev => {
            const next = {}
            for (const [key, value] of Object.entries(prev)) {
              const remove = (project.directories ?? []).some(directory => isUnder(key, directory.path))
              if (!remove) next[key] = value
            }
            return next
          })
        }, t('noticeRemoved'))
      }

      async function purgeWorkspace(project) {
        const affected = (state.sessions ?? []).filter(session => (project.directories ?? []).some(directory => isUnder(sessionDirectory(session), directory.path)))
        if (affected.some(session => session.running === true)) { notify(t('purgeHasRunning'), 'error'); return }
        if (!window.confirm(t('confirmPurgeWorkspace') + String(affected.length))) return
        await runAction(async () => {
          await api.purgeWorkspace(project.id)
          setExpandedProjects(prev => { const next = { ...prev }; delete next[project.id]; return next })
          window.dispatchEvent(new CustomEvent('workspace-tree:sessions-purged', { detail: { sessionIds: affected.map(session => session.id) } }))
        }, t('noticePurged'))
      }

      async function submitDialog(event) {
        if (event) event.preventDefault()
        if (dialog === null || actionBusy) return
        const value = dialog.value
        if (dialog.kind === 'createWorkspace') {
          await runAction(async () => {
            const created = (await api.createPendingWorkspace(value)).workspace
            setDialog(null)
            let dir
            try {
              dir = await host.pickDirectory()
            } catch (error) {
              notify(`${t('noticeNamed')}：${messageOf(error)}`, 'error')
              return
            }
            if (typeof dir !== 'string' || dir.length === 0) {
              notify(t('noticeNamed'), 'ok')
              return
            }
            const bound = await api.bindPendingWorkspace(created.id, dir)
            const project = bound.workspace
            setExpandedProjects(prev => ({ ...prev, [project.id]: true }))
            setExpandedDirs(prev => ({ ...prev, [bound.directory.path]: true }))
            void refreshDirectoryNow(bound.directory.path)
            notify(t('noticeBound'), 'ok')
          }, null)
          return
        }
        await runAction(async () => {
          if (dialog.kind === 'newFolder') {
            await api.createFolder(dialog.parent, value)
            setExpandedDirs(prev => ({ ...prev, [dialog.parent]: true }))
            setDialog(null)
      } else if (dialog.kind === 'renameSession') {
        // @dxy 2026-12-21: 走 DSH 原生会话重命名能力，仅改名，不改目录绑定或历史正文
        await host.renameSession(dialog.id, value.trim())
        setDialog(null)
      } else if (dialog.kind === 'renameWorkspace') {
        await api.renameWorkspace(dialog.id, value)
        setDialog(null)
      } else if (dialog.kind === 'moveWorkspace') {
        await api.moveDirectory(dialog.fromId, value, dialog.path)
        setDialog(null)
      }
      }, dialog.kind === 'newFolder' ? t('noticeFolderCreated') : dialog.kind === 'renameSession' ? t('noticeSessionRenamed') : dialog.kind === 'moveWorkspace' ? t('noticeWorkspaceChanged') : t('noticeRenamed'))
      }

      function bindingForPath(target) {
        const wanted = normPath(target)
        for (const workspace of state.workspaces ?? []) {
          for (const directory of workspace.directories ?? []) {
            if (normPath(directory.path) === wanted) return { workspaceId: workspace.id, workspaceTitle: workspace.title }
          }
        }
        return null
      }
      function openFolderMenu(event, path, title) {
        event.preventDefault()
        event.stopPropagation()
        clearHideTimer()
        const binding = bindingForPath(path)
        const missing = (state.missingDirectories ?? []).some(entry => normPath(entry.path) === normPath(path))
        host.openMenu({ kind: 'workspaceTree.folder', value: { path, title, isRoot: binding !== null, binding, missing } }, { x: event.clientX, y: event.clientY })
      }
      function openFileMenu(event, path, title) {
        event.preventDefault()
        event.stopPropagation()
        clearHideTimer()
        host.openMenu({ kind: 'workspaceTree.file', value: { path, title } }, { x: event.clientX, y: event.clientY })
      }
      function openWorkspaceMenu(event, project) {
        event.preventDefault()
        event.stopPropagation()
        clearHideTimer()
        host.openMenu({ kind: 'workspaceTree.workspace', value: { id: project.id, title: project.title, directories: project.directories ?? [], abnormal: (state.missingDirectories ?? []).some(entry => entry.workspaceId === project.id) } }, { x: event.clientX, y: event.clientY })
      }
      function openSessionMenu(event, folderPath, folderTitle, session) {
        event.preventDefault()
        event.stopPropagation()
        clearHideTimer()
        const listed = (state.sessions ?? []).find(item => item.id === session.id) ?? session
        host.openMenu({ kind: 'workspaceTree.session', value: { id: session.id, path: folderPath, title: folderTitle, currentTitle: typeof session.title === 'string' ? session.title.trim() : '', archived: session.archived === true, running: listed.running === true } }, { x: event.clientX, y: event.clientY })
      }
      function startSessionRelocation(session) {
        if (session.running === true) { notify(t('pickerBlockedRunning'), 'error'); return }
        const snapshot = host.getSnapshot()
        const live = Object.values(snapshot?.byId ?? {}).find(row => (row.id ?? row.sessionId) === session.id)
        if ((live?.retainedBy?.mainView ?? 0) > 0) { notify(t('pickerBlockedOpen'), 'error'); return }
        setPicker({ kind: 'session', sessionId: session.id, currentDirectory: sessionDirectory(session) ?? '', title: t('pickerTitleChange') })
      }
      async function choosePicked(target) {
        const current = picker
        if (current === null || typeof target !== 'string' || target.length === 0) return
        setPicker(null)
        await runAction(async () => {
          if (current.kind === 'session') await api.relocateSession(current.sessionId, target)
          else if (current.kind === 'newSession') {
            const result = await api.createSession(target)
            try { host.openSession(result.sessionId) } catch (error) { notify(messageOf(error), 'error') }
            return
          }
        }, null)
      }

      const menuView = menu === null ? null : (() => {
        const items = []
        const item = (id, icon, label, run, danger = false) => items.push(h('button', {
          key: id, type: 'button', className: 'wt-menu-item' + (danger ? ' wt-menu-danger' : ''), role: 'menuitem',
          // Let React commit the dismissed menu/list before an action may open
          // a blocking native confirm; otherwise the menu stays painted behind it.
          onClick: () => { setMenu(null); window.setTimeout(() => { void run() }, 0) },
        }, icon ? h(Icon, { name: icon, size: 14 }) : null, label))
        if (menu.type === 'folder') {
          item('new-session', 'message', t('newSession'), () => createSession(menu.path))
          item('new-folder', 'folder-plus', t('newFolder'), () => { setDialog({ kind: 'newFolder', parent: menu.path, value: '' }) })
          if (!menu.isRoot) item('delete-folder', 'trash', t('deleteFolder'), () => deleteFolder(menu.path, false), true)
          if (!menu.isRoot) items.push(h('div', { key: 'sep-a', className: 'wt-menu-sep' }))
          item('open-folder', 'link', t('openFolder'), () => openFolder(menu.path))
          if (menu.binding !== null && menu.binding !== undefined) {
            items.push(h('div', { key: 'sep-bind', className: 'wt-menu-sep' }))
            item('relocate-directory', 'folder', t('relocateDirectory'), () => relocateDirectory(menu.binding.workspaceId, menu.path))
            item('change-workspace', 'folder', t('changeWorkspace'), () => {
              const target = (state.workspaces ?? []).find(workspace => workspace.id !== menu.binding.workspaceId)
              if (target === undefined) notify(t('changeWorkspaceHint'), 'error')
              else setDialog({ kind: 'moveWorkspace', fromId: menu.binding.workspaceId, path: menu.path, value: target.id })
            })
            item('unbind-directory', 'trash', t('unbindDirectory'), () => unbindDirectory(menu.binding.workspaceId, menu.path), true)
          }
        } else if (menu.type === 'workspace') {
          item('add-directory', 'folder-plus', t('bindFolder'), () => bindPendingWorkspace({ id: menu.projectId, title: menu.title }))
          items.push(h('div', { key: 'sep-c', className: 'wt-menu-sep' }))
          item('rename-workspace', 'edit', t('renameWorkspace'), () => { setDialog({ kind: 'renameWorkspace', id: menu.projectId, value: menu.title }) })
          if ((state.missingDirectories ?? []).some(entry => entry.workspaceId === menu.projectId)) item('purge-workspace', 'trash', t('purgeWorkspace'), () => purgeWorkspace({ id: menu.projectId, title: menu.title, directories: menu.directories }), true)
          else item('remove-workspace', 'trash', t('removeWorkspace'), () => removeWorkspace({ id: menu.projectId, title: menu.title, directories: menu.directories }), true)
        } else if (menu.type === 'session') {
          item('new-session', 'message', t('newSession'), () => createSession(menu.path))
          item('copy-session-id', 'copy', t('copySessionId'), () => copySessionId(menu.sessionId))
          const listed = (state.sessions ?? []).find(session => session.id === menu.sessionId)
          if (listed !== undefined) item('change-session-directory', 'folder', t('changeSessionDirectory'), () => startSessionRelocation(listed))
          item(menu.archived ? 'unarchive-session' : 'archive-session', 'archive', t(menu.archived ? 'unarchiveSession' : 'archiveSession'), () => toggleArchiveSession({ id: menu.sessionId, archived: menu.archived }))
          items.push(h('div', { key: 'sep-session', className: 'wt-menu-sep' }))
          item('delete-session', 'trash', t('deleteSession'), () => deleteSession(menu.sessionId), true)
        }
        const left = Math.max(6, Math.min(menu.x, (window.innerWidth || 1200) - 250))
        const top = Math.max(6, Math.min(menu.y, (window.innerHeight || 800) - 30 - items.length * 31 - (menu.type === 'session' ? 0 : 40)))
        return h('div', { ref: menuRef, className: 'wt-menu', role: 'menu', style: { left: `${left}px`, top: `${Math.max(6, top)}px` } }, items)
      })()

      const popoverView = popover === null ? null : (() => {
        const popoverWorkspace = popover.workspaceId ? (state.workspaces ?? []).find(workspace => workspace.id === popover.workspaceId) : null
        const list = popoverWorkspace !== null && popoverWorkspace !== undefined
          ? sessionsForWorkspace(popoverWorkspace)
          : sessionsFor(popover.path)
        return h('div', {
          ref: popoverRef,
          className: 'wt-popover' + (nativeMenuOpen ? ' wt-popover-suppressed' : ''), role: 'dialog', 'aria-label': `${popover.title} · ${t('sessions')}`,
          style: { left: `${popover.left}px`, top: `${popover.top}px` },
          onMouseEnter: clearHideTimer, onMouseLeave: scheduleHide, onPointerEnter: clearHideTimer, onPointerLeave: scheduleHide,
          onContextMenu: event => popoverWorkspace !== null && popoverWorkspace !== undefined
            ? openWorkspaceMenu(event, popoverWorkspace)
            : openFolderMenu(event, popover.path, popover.title),
        },
        h('div', { className: 'wt-pop-head' }, h('span', { className: 'wt-pop-title' }, popover.title), h('span', null, `${list.length} ${t('sessions')}`)),
        list.length === 0
          ? h('div', { className: 'wt-pop-empty' }, t('noSessions'))
          : h('div', { className: 'wt-pop-list' }, list.map(session => h('button', {
              key: session.id, type: 'button', className: 'wt-pop-session' + (session.archived ? ' wt-pop-session-archived' : ''), title: session.id,
              'aria-label': `${t('openSessionAria')} ${sessionTitle(session)}`,
              onClick: () => { setPopover(null); try { host.openSession(session.id) } catch (error) { notify(messageOf(error), 'error') } },
              onContextMenu: event => openSessionMenu(event, popover.path || sessionDirectory(session) || popoverWorkspace?.directories?.[0]?.path || '', popover.title, session),
            },
            h(Icon, { name: 'message', size: 13 }),
            h('span', { className: 'wt-pop-session-name' }, sessionTitle(session)),
            h('span', { className: 'wt-pop-session-sub' }, session.archived ? t('archivedTag') : session.running ? '●' : formatRelativeTime(session.updatedAt))))))
      })()

      const dialogView = dialog === null ? null : h('div', {
        className: 'wt-overlay', role: 'presentation',
        onMouseDown: event => { if (event.target === event.currentTarget && !actionBusy) setDialog(null) },
      }, h('form', { className: 'wt-dialog', role: 'dialog', 'aria-modal': true, onSubmit: submitDialog,
        onKeyDown: event => { if (event.key === 'Escape' && !actionBusy) setDialog(null) },
      },
      h('h3', { className: 'wt-dialog-title' }, dialog.kind === 'renameSession' ? t('renameSession') : dialog.kind === 'moveWorkspace' ? t('changeWorkspaceTitle') : dialog.kind === 'newFolder' ? t('folderNameTitle') : dialog.kind === 'createWorkspace' ? t('createWorkspaceTitle') : t('renameTitle')),
      dialog.kind === 'moveWorkspace' ? h('p', { className: 'wt-message' }, t('changeWorkspaceHint')) : null,
      dialog.kind === 'moveWorkspace' ? h('select', {
        className: 'wt-input', 'aria-label': t('chooseTargetWorkspace'), value: dialog.value,
        onChange: event => { const value = event.target.value; setDialog(prev => prev === null ? null : { ...prev, value }) },
      }, (state.workspaces ?? []).filter(workspace => workspace.id !== dialog.fromId).map(workspace => h('option', { key: workspace.id, value: workspace.id }, workspace.title))) : h('input', {
        ref: dialogInputRef, className: 'wt-input', type: 'text', value: dialog.value,
        placeholder: dialog.kind === 'renameSession' ? t('sessionNamePlaceholder') : dialog.kind === 'newFolder' ? t('folderNamePlaceholder') : dialog.kind === 'createWorkspace' ? t('createWorkspacePlaceholder') : t('workspaceNamePlaceholder'),
        'aria-label': dialog.kind === 'renameSession' ? t('sessionNamePlaceholder') : dialog.kind === 'newFolder' ? t('folderNamePlaceholder') : dialog.kind === 'createWorkspace' ? t('createWorkspacePlaceholder') : t('workspaceNamePlaceholder'),
        onChange: event => { const value = event.target.value; setDialog(prev => prev === null ? null : { ...prev, value }) },
      }),
      h('div', { className: 'wt-dialog-actions' },
        h('button', { type: 'button', className: 'wt-btn', disabled: actionBusy, onClick: () => setDialog(null) }, t('cancel')),
        h('button', { type: 'submit', className: 'wt-btn wt-btn-primary', disabled: actionBusy || dialog.value.trim().length === 0 }, actionBusy ? t('busy') : dialog.kind === 'createWorkspace' ? t('nextChooseFolder') : t('confirm')))))

      function renderDirectory(parentPath, depth) {
        const messageIndent = { paddingLeft: `${14 + depth * 16}px` }
        // A missing/unreadable folder is communicated by its red row only;
        // inline error text would change row heights and shift the tree.
        if (dirErrors[parentPath]) return null
        const list = entries[parentPath]
        if (!list) return h('div', { key: 'loading:' + parentPath, className: 'wt-message', style: messageIndent }, t('loadingDir'))
        if (list.length === 0) return h('div', { key: 'empty:' + parentPath, className: 'wt-message', style: messageIndent }, t('emptyDir'))
        const nodes = []
        for (const entry of list) {
          const indent = { paddingLeft: `${14 + depth * 16}px` }
          if (entry.type === 'dir') {
            const open = expandedDirs[entry.path] === true
            const missing = Boolean(dirErrors[entry.path])
            const activeDirectoryRow = activeDirectoryKey !== null && normPath(entry.path) === activeDirectoryKey
            const group = sessionsFor(entry.path)
            const countText = countLabel(group)
            nodes.push(h(Fragment, { key: entry.path },
              h('button', {
                type: 'button', className: 'wt-row wt-folder-row' + (missing ? ' wt-dir-missing' : '') + (activeDirectoryRow ? ' wt-active-dir' : ''), style: indent, 'aria-expanded': open, 'aria-invalid': missing ? 'true' : undefined, 'data-wt-active-dir': activeDirectoryRow ? 'true' : undefined,
                onClick: () => {
                  const next = !open
                  setExpandedDirs(prev => ({ ...prev, [entry.path]: next }))
                  if (next) void refreshDirectoryNow(entry.path)
                },
                onContextMenu: event => openFolderMenu(event, entry.path, entry.name),
              },
              h('span', { className: 'wt-chevron' }, h(Icon, { name: open ? 'chevron-down' : 'chevron-right', size: 12 })),
              h(Icon, { name: open ? 'folder-open' : 'folder', size: 14 }),
              h('span', { className: 'wt-name' }, entry.name),
              // Counts and the hover list belong only to the directory that
              // actually records these sessions, never to its ancestors.
              group.length > 0 ? h('span', {
                className: 'wt-count wt-count-active', title: `${t('sessions')}: ${countText}`,
                onMouseEnter: event => { event.stopPropagation(); showPopover(event, entry.path, entry.name) },
                onMouseLeave: scheduleHide,
                onPointerEnter: event => { event.stopPropagation(); showPopover(event, entry.path, entry.name) },
                onPointerLeave: scheduleHide,
                onClick: event => { event.stopPropagation(); showPopover(event, entry.path, entry.name, true) },
              }, countText) : null),
              open ? renderDirectory(entry.path, depth + 1) : null))
          } else {
            nodes.push(h('button', {
              key: entry.path, type: 'button', className: 'wt-row wt-file-row', style: indent, title: entry.path,
              onContextMenu: event => openFileMenu(event, entry.path, entry.name),
              onClick: () => {
                try { host.openFile(entry.path) } catch (error) { notify(messageOf(error), 'error') }
              },
            },
            h('span', { className: 'wt-chevron' }), h(Icon, { name: 'file', size: 13 }), h('span', { className: 'wt-name' }, entry.name)))
          }
        }
        return nodes
      }

      const projects = Array.isArray(state.workspaces) ? state.workspaces : []
      const archivedCount = state.sessions.filter(session => session.archived === true).length
      return h('div', { className: 'wt-root', ref: rootRef, 'aria-busy': actionBusy || loading },
        h('style', null, CSS),
        h('div', { className: 'wt-head' },
          h('span', { className: 'wt-head-title' }, t('heading')),
          h('span', { className: 'wt-head-actions' },
            // @dxy 2026-12-21: 定位按钮与刷新、新建工作区并列；无当前会话窗口时禁用
            h('button', {
              type: 'button', className: 'wt-icon-btn wt-locate-btn',
              title: activeDirectory === null ? t('locateNoSession') : t('locateActiveDir'),
              'aria-label': activeDirectory === null ? t('locateNoSession') : t('locateActiveDir'),
              disabled: actionBusy || activeDirectory === null, onClick: () => void locateActiveDirectory(),
            }, h(Icon, { name: 'locate', size: 15 })),
            h('button', {
              type: 'button',
              className: 'wt-icon-btn wt-refresh-btn' + (refreshing ? ' wt-spinning' : '') + (refreshCompleted ? ' wt-refresh-done' : ''),
              title: t('refreshDirs'), 'aria-label': refreshCompleted ? t('refreshDone') : t('refreshDirs'),
              disabled: actionBusy || refreshing || refreshCompleted, onClick: () => void manualRefresh(),
            }, h(Icon, { name: refreshing ? 'refresh' : refreshCompleted ? 'check' : 'refresh', size: 15 })),
            h('button', { type: 'button', className: 'wt-icon-btn', title: t('addWorkspace'), 'aria-label': t('addWorkspace'), disabled: actionBusy, onClick: () => void addWorkspace() }, h(Icon, { name: 'plus', size: 16 })))),
        notice !== null ? h('div', { className: 'wt-notice wt-notice-' + notice.kind, role: notice.kind === 'error' ? 'alert' : 'status' },
          h('span', { style: { flex: 1 } }, notice.text),
          h('button', { type: 'button', className: 'wt-icon-btn', 'aria-label': 'close', onClick: () => setNotice(null) }, h(Icon, { name: 'close', size: 12 }))) : null,
        h('div', { className: 'wt-scroll' },
          h('div', { className: 'wt-scroll-content' },
        loading ? h('div', { className: 'wt-message' }, t('loading')) : null,
        fatal !== null ? h('div', { className: 'wt-message wt-message-error', role: 'alert' }, `${t('errorLoad')}：${fatal}`) : null,
        !loading && fatal === null && projects.length === 0 ? h('div', { className: 'wt-empty' },
          h('div', { className: 'wt-empty-title' }, t('emptyTitle')),
          h('div', null, t('emptyHint'))) : null,
        projects.map(workspace => {
          const open = expandedProjects[workspace.id] === true
          const all = sessionsForWorkspace(workspace)
          const allText = countLabel(all)
          const directories = Array.isArray(workspace.directories) ? workspace.directories : []
          return h('div', { key: workspace.id, className: 'wt-project' },
            h('button', {
              type: 'button', className: 'wt-row wt-project-row', 'aria-expanded': open,
              onClick: () => setExpandedProjects(prev => ({ ...prev, [workspace.id]: !open })),
              onContextMenu: event => openWorkspaceMenu(event, workspace),
            },
            h('span', { className: 'wt-chevron' }, h(Icon, { name: open ? 'chevron-down' : 'chevron-right', size: 12 })),
            h(Icon, { name: open ? 'folder-open' : 'folder', size: 15 }),
            h('span', { className: 'wt-name wt-workspace-name', title: workspace.title }, workspace.title),
            all.length > 0 ? h('span', {
              className: 'wt-count' + (all.length > 0 ? ' wt-count-active' : ''), title: `${t('sessions')}: ${allText}`,
              onMouseEnter: event => { event.stopPropagation(); showPopover(event, null, workspace.title, false, workspace.id) },
              onMouseLeave: scheduleHide,
              onPointerEnter: event => { event.stopPropagation(); showPopover(event, null, workspace.title, false, workspace.id) },
              onPointerLeave: scheduleHide,
              onClick: event => { event.stopPropagation(); showPopover(event, null, workspace.title, true, workspace.id) },
            }, allText) : null),
            open ? h('div', { className: 'wt-tree' },
              directories.length === 0
                ? h('button', {
                    type: 'button', className: 'wt-message wt-add-directory', style: { paddingLeft: '30px' },
                    onClick: () => void bindPendingWorkspace(workspace),
                  }, t('noDirectories'))
                : directories.map(directory => {
                    const pathValue = directory.path
                    const name = pathValue.split(/[\\/]/).filter(Boolean).pop() || pathValue
                    const directoryOpen = expandedDirs[pathValue] === true
                    const directoryMissing = Boolean(dirErrors[pathValue]) || (state.missingDirectories ?? []).some(entry => normPath(entry.path) === normPath(pathValue))
                    const activeDirectoryRow = activeDirectoryKey !== null && normPath(pathValue) === activeDirectoryKey
                    const group = sessionsFor(pathValue)
                    const countText = countLabel(group)
                    return h(Fragment, { key: workspace.id + ':' + pathValue },
                      h('button', {
                        type: 'button', className: 'wt-row wt-directory-row' + (directoryMissing ? ' wt-dir-missing' : '') + (activeDirectoryRow ? ' wt-active-dir' : ''), style: { paddingLeft: '30px' }, 'aria-expanded': directoryOpen, 'aria-invalid': directoryMissing ? 'true' : undefined, 'data-wt-active-dir': activeDirectoryRow ? 'true' : undefined,
                        onClick: () => {
                          const next = !directoryOpen
                          setExpandedDirs(prev => ({ ...prev, [pathValue]: next }))
                          if (next) void refreshDirectoryNow(pathValue)
                        },
                        onContextMenu: event => openFolderMenu(event, pathValue, name),
                      },
                      h('span', { className: 'wt-chevron' }, h(Icon, { name: directoryOpen ? 'chevron-down' : 'chevron-right', size: 12 })),
                      h(Icon, { name: directoryOpen ? 'folder-open' : 'folder', size: 14 }),
                      h('span', { className: 'wt-name', title: pathValue }, name),
                      group.length > 0 ? h('span', {
                        className: 'wt-count wt-count-active',
                        title: `${t('sessions')}: ${countText}`,
                        onMouseEnter: event => { event.stopPropagation(); showPopover(event, pathValue, name) },
                        onMouseLeave: scheduleHide,
                        onPointerEnter: event => { event.stopPropagation(); showPopover(event, pathValue, name) },
                        onPointerLeave: scheduleHide,
                        onClick: event => { event.stopPropagation(); showPopover(event, pathValue, name, true) },
                      }, countText) : null),
                      directoryOpen ? renderDirectory(pathValue, 2) : null)
                  })
            ) : null)
        }),
        archivedCount > 0 ? h(Fragment, { key: 'archived-section' },
          h('button', {
            type: 'button', className: 'wt-archived-toggle', 'aria-pressed': showArchived,
            onClick: () => setShowArchived(value => !value),
          }, h(Icon, { name: 'archive', size: 13 }), h('span', { className: 'wt-name' }, t(showArchived ? 'hideArchived' : 'showArchived')), h('span', { className: 'wt-count' }, String(archivedCount))),
          showArchived ? h('div', { className: 'wt-archived-list', role: 'group', 'aria-label': t('archivedTag') },
            state.sessions.filter(session => session.archived === true).sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0)).map(session => {
              const directory = sessionDirectory(session)
              const folderName = typeof directory === 'string' ? (directory.split(/[\\/]/).filter(Boolean).pop() || '') : ''
              return h('button', {
                key: 'archived:' + session.id, type: 'button', className: 'wt-row wt-archived-row', title: directory ?? session.id,
                onClick: () => { setPopover(null); try { host.openSession(session.id) } catch (error) { notify(messageOf(error), 'error') } },
                onContextMenu: event => openSessionMenu(event, directory ?? '', session.title || t('archivedTag'), session),
              },
              h(Icon, { name: 'message', size: 13 }),
              h('span', { className: 'wt-name' }, sessionTitle(session)),
              folderName.length > 0 ? h('span', { className: 'wt-archived-folder' }, folderName) : null)
            })) : null) : null)),
        popoverView, menuView, dialogView,
        picker === null ? null : h(DirectoryPicker, {
          roots: [...new Set((state.workspaces ?? []).filter(workspace => picker.kind !== 'newSession' || picker.workspaceId === null || workspace.id === picker.workspaceId).flatMap(workspace => (workspace.directories ?? []).map(directory => directory.path)))],
          title: picker.title,
          currentDirectory: picker.currentDirectory ?? '',
          warning: t(picker.kind === 'session' ? 'pickerWarning' : 'pickerNewSessionHint'),
          t,
          onPick: target => void choosePicked(target),
          onClose: () => setPicker(null),
        }))
    }

    function sessionFileAddress(sessionId, filePath) {
      const encodeSegment = value => encodeURIComponent(value).replace(/%3A/gi, ':')
      const normalized = String(filePath).replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
      return `dsh-resource://file/session/${encodeSegment(sessionId)}/${normalized.split('/').map(encodeSegment).join('/')}`
    }

    return {
      // @dxy修改 2026-12-21: 注入原生 layout 服务，通用识别任意插件主面板
      // @dxy修改 2026-12-21: 增注 uiSession，读取 DSH 当前实际显示的主会话
      inject: ['slots', 'locale', 'uiWorkspace', 'sessions', 'workspaces', 'sidebarRight', 'contextMenus', 'layout', 'uiSession'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dictionaries))
        const t = ctx.locale.bind(NS)
        const nativeStart = Object.getPrototypeOf(ctx.uiWorkspace)?.startSession ?? ctx.uiWorkspace.startSession
        if (typeof nativeStart === 'function' && String(ctx.uiWorkspace.startSession).includes('startSessionProxy')) ctx.uiWorkspace.startSession = nativeStart
        // @dxy 2026-12-22: 左上角新会话/快捷键未指定工作区时先解析默认工作区，没有则由 Host 自动创建，再走原生创建并复用空白会话
        const startSessionProxy = function (workspaceId, options) {
          if (workspaceId !== undefined) return nativeStart.call(ctx.uiWorkspace, workspaceId, options)
          void (async () => {
            try {
              const resolved = await api.resolveDefaultWorkspace()
              if (options === undefined) {
                const created = await api.createSession(resolved.directory)
                host.openSession(created.sessionId)
                return
              }
              const workspaceList = ctx.workspaces?.list ?? ctx.uiWorkspace.workspaces?.list
              if (workspaceList?.getSnapshot !== undefined) {
                let ready = false
                const deadline = Date.now() + 3000
                while (Date.now() < deadline) {
                  const items = workspaceList.getSnapshot()?.items ?? []
                  if (items.some(item => item.workspaceId === resolved.workspaceId)) { ready = true; break }
                  await new Promise(resolve => setTimeout(resolve, 50))
                }
                if (!ready) {
                  const created = await api.createSession(resolved.directory)
                  host.openSession(created.sessionId)
                  return
                }
              }
              nativeStart.call(ctx.uiWorkspace, resolved.workspaceId, options)
            } catch (error) {
              console.error('[workspace-tree] new session in default workspace failed', error)
            }
          })()
        }
        ctx.effect(() => {
          ctx.uiWorkspace.startSession = startSessionProxy
          return () => { if (ctx.uiWorkspace.startSession === startSessionProxy) ctx.uiWorkspace.startSession = nativeStart }
        }, 'workspace-tree: route new sessions to default workspace')
        const host = {
          t,
          openMenu: (target, point) => ctx.contextMenus.open(target, point),
          hasOpenMenu: () => ctx.contextMenus.active.getSnapshot() !== null,
          subscribeMenu: listener => ctx.contextMenus.active.subscribe(listener),
          pickDirectory: () => ctx.uiWorkspace.pickDirectory(),
          openSession: sessionId => {
            window.dispatchEvent(new CustomEvent('workspace-tree:session-open-request', { detail: { sessionId } }))
            ctx.uiWorkspace.openSession(sessionId)
          },
          startSession: () => {
            window.dispatchEvent(new CustomEvent('workspace-tree:session-new-request'))
            ctx.uiWorkspace.startSession()
          },
          clearSession: () => {
            if (typeof ctx.uiWorkspace.clearMain === 'function') { ctx.uiWorkspace.clearMain(); return }
            if (typeof ctx.layout?.selectPanel === 'function') { ctx.layout.selectPanel(null); return }
            throw new Error('当前 DSH 版本不支持空白会话视图')
          },
          getTabsClosedAll: async () => {
            const response = await fetch(API + '/tabs', { credentials: 'same-origin', cache: 'no-store' })
            const data = await response.json()
            if (!response.ok || data?.ok !== true) throw new Error(data?.error || '读取页签状态失败')
            return data.closedAll === true
          },
          setTabsClosedAll: async closed => {
            const response = await fetch(API + '/tabs/closed-all', {
              method: 'POST', credentials: 'same-origin', cache: 'no-store',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ closed: closed === true }),
            })
            const data = await response.json()
            if (!response.ok || data?.ok !== true) throw new Error(data?.error || '保存页签状态失败')
            return data.closedAll === true
          },
          getTabsState: async () => {
            const response = await fetch(API + '/tabs', { credentials: 'same-origin', cache: 'no-store' })
            const data = await response.json()
            if (!response.ok || data?.ok !== true) throw new Error(data?.error || '读取页签状态失败')
            return {
              closedAll: data.closedAll === true,
              order: Array.isArray(data.order) ? data.order : [],
              minimized: Array.isArray(data.minimized) ? data.minimized : [],
            }
          },
          setTabsState: async patch => {
            const response = await fetch(API + '/tabs/state', {
              method: 'POST', credentials: 'same-origin', cache: 'no-store',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(patch),
            })
            const data = await response.json()
            if (!response.ok || data?.ok !== true) throw new Error(data?.error || '保存页签状态失败')
            return { closedAll: data.closedAll === true, order: data.order, minimized: data.minimized }
          },
          getSnapshot: () => ctx.sessions.list.getSnapshot(),
          subscribe: listener => ctx.sessions.list.subscribe(listener),
          // @dxy 2026-12-21: DSH 原生当前主面板状态；activePanelId 为 null 才是会话页
          getPanelInfo: () => ctx.layout.panelInfo.getSnapshot(),
          subscribePanel: listener => ctx.layout.panelInfo.subscribe(listener),
          // @dxy 2026-12-21: DSH uiSession 当前主绑定 key 即当前显示的会话 id；比遍历 retainedBy 更准确
          getCurrentSessionId: () => ctx.uiSession.adapter.current.getSnapshot().key ?? null,
          subscribeCurrentSession: listener => ctx.uiSession.adapter.current.subscribe(listener),
          archiveSession: sessionId => ctx.uiWorkspace.archiveSession(sessionId),
          unarchiveSession: sessionId => ctx.uiWorkspace.unarchiveSession(sessionId),
          // @dxy 2026-12-21: 复用 DSH 官方会话重命名通道（与原生重命名对话框同一 API），不手改会话文件
          renameSession: async (sessionId, title) => {
            const result = await ctx.sessions.using(sessionId, { source: 'workspaceOperation' }, reference => reference.binding.session.rename(title))
            if (!result.ok) throw new Error(result.error.message)
          },
          openFile: filePath => {
            const snapshot = ctx.sessions?.list?.getSnapshot?.()
            const current = Object.values(snapshot?.byId ?? {}).find(row => (row.retainedBy?.mainView ?? 0) > 0)
            if (current === undefined) throw new Error('请先打开一个会话，再点击文件预览')
            const sessionId = current.id ?? current.sessionId
            const address = sessionFileAddress(sessionId, filePath)
            ctx.sidebarRight.openResourceIn(sessionId, address, { destination: 'sidebar' })
          },
        }
        const dispatchMenu = (action, payload) => window.dispatchEvent(new CustomEvent('workspace-tree:menu-action', { detail: { action, payload } }))
        const menuAction = (id, labelKey, run, extra = {}) => ({ id, label: t(labelKey), run, ...extra })
        ctx.effect(() => ctx.contextMenus.register({
          id: 'workspaceTree.folder', target: 'workspaceTree.folder', order: 100,
          resolve: v => {
            const actions = [
              menuAction('new-session', 'newSession', () => dispatchMenu('new-session', v)),
              menuAction('copy-directory-path', 'copyDirectoryPath', () => dispatchMenu('copy-directory-path', v)),
              menuAction('new-folder', 'newFolder', () => dispatchMenu('new-folder', v)),
            ]
            if (!v.isRoot) actions.push(menuAction('delete-folder', 'deleteFolder', () => dispatchMenu('delete-folder', v), { danger: true }))
            actions.push(menuAction('open-folder', 'openFolder', () => dispatchMenu('open-folder', v), { separatorBefore: true }))
            if (v.binding) {
              actions.push(menuAction('change-workspace', 'changeWorkspace', () => dispatchMenu('change-workspace', v), { separatorBefore: true }))
              actions.push(menuAction('relocate-directory', 'relocateDirectory', () => dispatchMenu('relocate-directory', v)))
              actions.push(menuAction('unbind-directory', 'unbindDirectory', () => dispatchMenu('unbind-directory', v), { danger: true }))
            }
            return actions
          },
        }))
        ctx.effect(() => ctx.contextMenus.register({
          id: 'workspaceTree.file', target: 'workspaceTree.file', order: 100,
          resolve: v => [
            menuAction('copy-file-path', 'copyFilePath', () => dispatchMenu('copy-file-path', v)),
            menuAction('open-file-folder', 'openContainingFolder', () => dispatchMenu('open-file-folder', v), { separatorBefore: true }),
          ],
        }))
        ctx.effect(() => ctx.contextMenus.register({
          id: 'workspaceTree.workspace', target: 'workspaceTree.workspace', order: 100,
          resolve: v => {
            return [
              menuAction('bind-folder', 'bindFolder', () => dispatchMenu('bind-folder', v)),
              menuAction('rename-workspace', 'renameWorkspace', () => dispatchMenu('rename-workspace', v), { separatorBefore: true }),
              v.abnormal
                ? menuAction('purge-workspace', 'purgeWorkspace', () => dispatchMenu('purge-workspace', v), { danger: true })
                : menuAction('remove-workspace', 'removeWorkspace', () => dispatchMenu('remove-workspace', v), { danger: true }),
            ]
          },
        }))
        ctx.effect(() => ctx.contextMenus.register({
          id: 'workspaceTree.session', target: 'workspaceTree.session', order: 100,
          resolve: v => {
            return [
              menuAction('new-session', 'newSession', () => dispatchMenu('new-session', v)),
              menuAction('rename-session', 'renameSession', () => dispatchMenu('rename-session', v)),
              menuAction('copy-session-id', 'copySessionId', () => dispatchMenu('copy-session-id', v)),
              menuAction('change-session-directory', 'changeSessionDirectory', () => dispatchMenu('change-session-directory', v)),
              menuAction(v.archived ? 'unarchive-session' : 'archive-session', v.archived ? 'unarchiveSession' : 'archiveSession', () => dispatchMenu('toggle-archive-session', v)),
              menuAction('delete-session', 'deleteSession', () => dispatchMenu('delete-session', v), { danger: true, separatorBefore: true }),
            ]
          },
        }))
        ctx.effect(() => ctx.contextMenus.register({
          id: 'workspaceTree.tab', target: 'workspaceTree.tab', order: 100,
          resolve: v => [
            menuAction('rename-session', 'renameSession', () => dispatchMenu('rename-session', v)),
            menuAction('tab-first', 'tabMoveFirst', () => dispatchMenu('tab-first', v), { disabled: v.canLeft !== true, separatorBefore: true }),
            menuAction('tab-left', 'tabMoveLeft', () => dispatchMenu('tab-left', v), { disabled: v.canLeft !== true }),
            menuAction('tab-right', 'tabMoveRight', () => dispatchMenu('tab-right', v), { disabled: v.canRight !== true }),
            menuAction('tab-last', 'tabMoveLast', () => dispatchMenu('tab-last', v), { disabled: v.canRight !== true }),
            menuAction('tab-close-others', 'tabCloseOthers', () => dispatchMenu('tab-close-others', v), { disabled: v.canCloseOthers !== true, separatorBefore: true }),
            menuAction('tab-close-all', 'tabCloseAll', () => dispatchMenu('tab-close-all', v), { disabled: v.canCloseAll !== true }),
          ],
        }))
        ctx.slots.inject('sidebar.workspaces', () => ctx.slots.register({
          // Shipped WorkspaceBrowser occupies this single slot at the default
          // priority 0. Lower priority wins, so -1 intentionally shadows it.
          name: 'sidebar.workspaces', priority: -1, locale: NS, inject: () => ({ host }),
        }, Page))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'workspace-tree-session-tabs', order: 20, locale: NS, inject: () => ({ host }),
        }, SessionTabs))
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: 'workspace-tree-tab-anchor', order: -1000,
        }, TabAnchor))
      },
    }
  },
})
