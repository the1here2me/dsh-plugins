# Changelog

## [0.1.8] - 2026-12-27

### Changed

- Verified compatibility with DSH 0.4.0-rc.1: `sessionController.resolveAgent/create/prompt/list`, agent creation/disposal events, scoped agent tool registration, web routes and client slot services used by the plugin remain compatible. Updated `engines.dsh` to `^0.4.0-rc.1`; no group-chat feature behavior changed.

## [0.1.7] - 2026-12-22

### Changed

- Removed the prescriptive `AGENTS.md` memory/verification workflow added in 0.1.4–0.1.6 from `MEMBER_POLICY`, coordinator positioning, the mention wake prompt, and the `group_say` tool description. Task communication is open-ended; details are agreed in conversation rather than fixed in plugin prompts.
- Kept the general communication capabilities: user ↔ coordinator, coordinator ↔ member via `group_say` and `@member`, and member feedback to the coordinator. A mentioned member is simply asked to read `group_inbox`, handle the message, and reply to the sender with `group_say`.
- README now describes the group chat as flexible communication; it no longer prescribes when or how agents must write `AGENTS.md`.

## [0.1.6] - 2026-12-22

### Changed

- Clarified combined repair-and-remember requests (for example: investigate an API, never let the same problem recur, and remember it): the assignee must both finish and report the work and write the long-lived rule into its own workspace `AGENTS.md`, replying separately with the written content and file path. If it did not understand or failed to write, it must say so or ask instead of pretending.
- Coordinator positioning now requires verifying both parts: the member understood/completed the repair and explicitly confirmed what was written to its own `AGENTS.md` including the path. If the memory confirmation is missing, the coordinator must explicitly ask again; only after both confirmations may it tell the user the task is complete and the issue will not recur. A bare “已处理” is not enough for that assurance.

## [0.1.5] - 2026-12-22

### Changed

- Ordinary task execution no longer requires the assignee to write `AGENTS.md`. The mention wake prompt now asks the recipient to read `group_inbox`, handle and reply with `group_say`, and states that `AGENTS.md` is written only when explicitly asked to remember something; unclear requests should be clarified first.
- Coordinator positioning and the `group_say` tool description now define the verification loop: after giving a task/request, check the member's feedback for understanding and actual action; if a long-lived rule is needed but the member did not understand or did not store it in its own `AGENTS.md`, the coordinator asks again explicitly to remember it and waits for the content/path confirmation. Coordinator guidance recommends keeping this workflow in the coordinator's own `AGENTS.md`; pulled coordinators are not rewritten by the plugin.
- `MEMBER_POLICY` now limits `AGENTS.md` writes to explicit remember requests and tells members not to pretend they remembered something they did not understand.

## [0.1.4] - 2026-12-22

### Changed

- Expanded `MEMBER_POLICY`: when the user or coordinator asks a member to remember something, write it into the `AGENTS.md` corresponding to that member's own session working directory (create it if missing; never write into another member's or the plugin directory), then reply with `group_say @sender` stating what was remembered and the file path.
- Expanded the mention wake prompt so pulled/original sessions receive the same remember-and-feedback instruction, not only newly created members. The recipient is told to read `group_inbox`, handle the request, write a remember request to its own working-directory `AGENTS.md`, reply with `group_say`, and use task tools for formal tasks.
- Coordinator positioning now explicitly allows using `group_say` with `@member` to ask a member to remember rules or handle informal requests and wait for feedback, while formal assignment and acceptance remain on the task tools.

## [0.1.3] - 2026-12-22

### Changed

- Completed `@成员名` / `@用户` tokens now behave as atomic mention units inside the native textarea: Backspace inside or at the end of a token removes the whole token (including one trailing space), and Delete forward removes the whole token, leaving the caret at the token start. Normal character-by-character editing resumes while the `@` candidate picker is still open or for ordinary text.
- Right-clicking another member's message row in the chat stream now opens the same **提及** context menu as the right member rail and inserts `@发送者 ` into the draft. Own and system messages do not offer the action.

## [0.1.2] - 2026-12-22

### Changed

- Restored the `@成员名` mention syntax (and `@用户`) for user messages, group tools and route badges; the intermediate `提及:` syntax is no longer parsed.
- Removed the separate @ mention button and dropdown above the composer. Typing `@` directly in the existing native textarea now opens an anchored suggestion list above the input, filters as you type, supports ArrowUp/ArrowDown plus Tab/Enter selection and Escape closing. Pressing Enter after a complete `@成员名` still sends normally; Shift+Enter newline and IME composition behavior are unchanged.
- Right-clicking any right-rail member, including the coordinator/manager, still offers **提及** and inserts `@成员名 ` into the draft at the caret (or appends it). The input remains a plain native textarea with no extra @ toolbar.

## [0.1.1] - 2026-12-22

### Changed

- Mentions now use the plain `提及:成员名` syntax (ASCII colon) in user messages and group tools; legacy `@名字` syntax is no longer parsed or routed as a mention.
- Right-click any right-rail member row, including the coordinator/manager, to open a small context menu with **提及**. Choosing it inserts `提及:成员名 ` into the existing composer at the caret (or appends it) without changing the native textarea structure, IME handling, Enter-to-send or Shift+Enter behavior.
- UI mention affordances no longer display `@`: the toolbar button is labelled 提及, dropdown chips show `提及:成员名`, and delivery badges show `提及:成员名 已送达`. Chinese/English placeholders and hints now point users to right-click mentioning.

## [0.1.0] - 2026-12-20

### Added

- Local **Agent 群聊** main panel with group list, members, composer, pending-confirmation task cards, paged task board and task detail entries.
- Members are real DSH sessions: pulling an existing session only binds it (never injects directions); creating a member or coordinator makes a new session and stores its positioning for one-time delivery.
- Nine scoped tools for group status, inbox, chat, task drafting, claiming, fetching, listing, entering entries and task messages; tool schemas are normalized to raw JSON Schema for `ctx.tools.register`.
- SQLite task board (`data/group-chat.db`) with groups, members, messages, tasks, timeline entries, counters and user notices.
- User-confirmation gate: coordinator drafts stay `awaiting_confirm` (invisible to assignees, zero wakes); confirmation sends only task id and a short instruction to the assignee.
- Publisher-only acceptance/rejection, assignee-only claim/delivery/progress, multi-round return/rework, paginated task lists (10/20) and entry history.
- Short notifications only (never briefs, deliveries, reviews, thinking or chat bodies); durable notification cursor with no replay and an in-app notification dialog.
- Honest delivery reporting through the public session controller; failed wakes are returned as `delivered: false`.
- Persistent per-task hop fuse and per-group rate fuse that survive restarts.
- Offline test suite for schema shape, store invariants, role/state authorization, draft invisibility, zero pre-confirmation wakes, short payload checks, failure surfacing, pagination/filtering and disposal cleanup.
- Local zh/en locale dictionaries, icon, README, MIT license.

### Fixed

- **群聊恢复为聊天层**：任务不再往群消息里刷屏。`taskCreate` / `taskClaim` / `taskEnter` / `taskMessage` / `taskConfirm` / `/task/comment` / `/task/cancel` 都不再插入 `task_*` 系统消息，任务进展、提问、交付、验收全部只写任务明细；群聊时间线只保留用户发言与成员 `group_say`。
- **角色改为自由文本 + 管家开关**：删除固定的 `coordinator/executor/tester/member` 枚举与 SQLite `CHECK` 约束，改为自由填写角色定位（如「后端工程师」）加每群唯一的 `is_coordinator` 标记；`group_task_create`、派活限制、移出限制、草稿可见性全部改按管家身份判断。
- **允许拉取已有会话当管家**：不再强制管家必须新建会话；拉取的管家不写入任何定位文本。
- 旧数据库自动迁移：检测旧的固定角色枚举表结构后重建 `members`，把旧角色映射为中文角色名并把 `coordinator` 置为管家，其余标记清除；迁移后写入 `PRAGMA user_version = 1`，不会重复执行。
- Tool outputs now pass through `toLosslessJson` before reaching `ctx.tools.register` output validation. The first real-DSH smoke run showed `group_inbox` and `group_task_get` were rejected with `invalid output: value is not lossless JSON` because they returned objects containing `undefined` fields; optional fields are now omitted (undefined array items become null).
- Member creation pre-validates duplicate names before creating a new session, avoiding stray empty sessions.
- Positioning delivery is guarded against concurrent duplicate sends; coordinator creation works even when the coordinator's direction text is empty.
- Task lists and `/tasks` now map raw SQLite rows correctly (assignee/publisher names), include `hasMore`, `offset`, `limit`; task list supports `state` and `mine` filters combined.
- Client fixes: `tasksView` referenced an undefined `task`; host locale is read from `props.host.t`; unused `layout`/`remote` injections removed and `uiWorkspace.pickDirectory` wired for directory selection; notification dialog wired; publisher-only review controls; coordinator can be created or pulled, renamed and toggled; member role is now a free-text field; native confirms replaced with in-app modals.
- 拉取会话列表不再出现无名幽灵：`/sessions` 过滤 `blank === true` 的空白草稿，并以只读方式跳过 `workspace-tree/deleted-sessions.json` 中已删除但 DSH 内存仍驻留的会话；对真正尚无标题的非空会话提供「目录名 · 短 ID」回退标题（`displayTitle`），不再直接展示整段 `session-…`。
- **QQ 群式界面整体重做**：三栏布局——左侧会话列表（群头像、最近消息摘要+时间、成员数），中间群聊（对齐的群头、头像、左/右对齐气泡、工具栏 `@ 提及` 弹层、发送/禁用态与空状态引导），右侧群成员栏（头像、自由角色定位、管家/运行中标记、编辑/移出）。用户消息右对齐主题色气泡，成员消息左对齐浅色气泡。
- **任务模块独立成抽屉界面**：聊天标题栏只有一个「任务」按钮（带待办角标）控制展开/收起，抽屉在标题栏下方覆盖中间聊天区域而不遮住成员栏；内部左侧为待确认卡片+状态/我的筛选+分页列表，右侧为任务说明与明细。`Esc`（无对话框时）也可收起。
- 后端为 QQ 式会话列表和任务卡片补齐数据：`GET /state` 的群列表返回 `memberCount`、`coordinatorName`、`lastMessage`；`GET /state?groupId=` 的 `tasks` 统一映射为展示视图（修复待确认卡片显示 `undefined → undefined` 的问题）；`GET /messages` 只返回 `kind='message'` 的聊天行，历史遗留的 `task_*` 行不会出现在聊天流。
- 空群引导：没有成员时中央给出「新建成员 / 拉取已有会话」主入口并隐藏不可用的输入框，右侧只保留简短提示；零任务时任务详情区显示零任务说明而不是不可执行的选择提示；任务界面使用更清晰的表面色阶。
- **拉取已有会话窗重做**：宽度提升到约 780px，统一为 DSH 原生白色表面、细边框、圆角和主按钮样式；修复旧 `.gc-session-list` 的 flex 收缩导致会话标题被纵向裁成残片的问题——现在标题完整单行显示，工作区 basename 与缩短 ID 作为次要信息，并提供品牌色选中态、勾选圆点、统一高度的输入框/复选框/按钮。会话超过 6 条自动分页，显示范围、总条数、上一页/下一页与页码，弹窗高度保持稳定；选择会话并填写称呼后才启用「加入群聊」。

### Verified

- 界面在真实桌面 DSH 重载后检查：空群引导、左侧摘要、三栏对齐、成员栏角色/管家标签、气泡渲染、任务按钮展开/收起（同一按钮）均可见；使用临时视觉夹具（真实库表结构 + 3 个假成员、5 条消息、2 个任务与 4 条明细）验证了成员消息、用户消息、待确认卡片和任务明细的实际渲染，确认 `undefined → undefined` 已修复，验证后夹具群及计数已删除。
- 拉取弹窗在真实 DSH 中重载验证：弹窗尺寸约 856×721（含窗口缩放），会话标题完整可见；另在页面内存中临时 mock 15 条会话验证分页：共 3 页、每页 6/6/3 条，上一页/下一页禁用状态正确，翻页后显示第 7–12、13–15 条，最后页选择第 14 条并填别名后「加入群聊」启用；验证后已通过 `location.reload()` 清除 mock 并确认真实会话列表恢复为 4 条，未真正加入任何 mock 会话。

- Real desktop DSH end-to-end smoke passed for one complete task lifecycle: coordinator created dedicated session → received user message via `sessionController.prompt` → drafted task (`awaiting_confirm`, assignee not woken) → user confirmed in UI → executor session woken and claimed → question woke coordinator → coordinator fetched details and replied → executor read README and delivered → coordinator fetched and accepted → state `done` in SQLite. Test group, sessions and DB were deleted afterward; profile bundle remains enabled.

### Known limits

- Local same-origin delivery only; remote delivery, push notifications and marketplace publishing are not implemented.
