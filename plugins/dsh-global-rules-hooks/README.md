# 规则配置（`dsh-global-rules-hooks`）

在 DSH 设置中管理全局 `AGENTS.md`、规则库和各个 **DSH 钩子**分别使用哪一个 Markdown 规则文件。

## 安装

- **dshmarket（收录后）**：在 DSH 的 **插件 → 发现 / 插件市场** 搜索 `dsh-global-rules-hooks`。
- **npm（发布后）**：在 DSH 的 **插件 → 添加插件** 中填入 `dsh-global-rules-hooks`。
- **直接从 GitHub**：在 DSH 的 **插件 → 添加插件** 中填入 `github:the1here2me/dsh-plugins#path:/plugins/dsh-global-rules-hooks`。

源码仓库：[the1here2me/dsh-plugins](https://github.com/the1here2me/dsh-plugins)。

## 位置

安装后打开 **设置 → 规则配置**。标题旁的圆圈感叹号按钮会显示功能说明；页面主体只保留配置控件。

## 功能

### 全局 AGENTS.md

开关 DSH 原生的 `$DSH_HOME/AGENTS.md`。开启时文件不存在会新建空白文件，存在则原样保留并由 DSH 内置 `dsh-agent-instructions` 在会话请求中加载；关闭会直接删除该文件且不留备份，重新开启只新建空白文件，不会恢复旧内容。开启、关闭前都会确认；关闭状态下不能编辑。

### DSH 钩子

DSH 没有名为 `UserPromptSubmit` 的钩子，那是 Claude Code 的名称。DSH 通过 Cordis 生命周期事件扩展；本插件适配以下真实事件，每个事件单独选择一个规则库内的 `.md` 文件，选择“不启用”即不注入：

| DSH 钩子 | 触发时机 | 注入方式 |
|---|---|---|
| `agent/pre-step` | 模型步骤开始前 | 仅当本步包含用户直接提交的消息时，把选定 MD 的全文作为持久 user 消息附在该条用户消息之后；相当于原全局规则注入方式 |
| `system-prompt/assemble` | 组装系统提示的 waterfall | 把选定 MD 作为额外上下文加入本次系统提示组装 |
| `tools/post-execute` | 每次工具执行结束、结果被接受后 | 把选定 MD 作为 `additionalContexts` 附给后续模型步骤 |

规则文件在每次触发时重新读取，修改后下一次触发生效，无需重启。`subagent` / `side` 等由 DSH 正常派生的步骤照常遵循其真实事件触发；`agent/pre-step` 只匹配用户直接输入，不因工具结果、定时任务或内部续轮重复附加。

每个钩子的文件框点击后会弹出树状选择对话框：可展开规则库文件夹，用单选圆圈勾选一个 `.md` 文件（或选择“不启用”），点击“确认”后才保存到该钩子；取消、关闭或点击遮罩不会修改配置。

### 规则库

- 点 **选择文件夹** 调用 DSH 原生目录选择器，选中目录后列出根目录及一级子目录中的 Markdown 文件，可展开、查看、编辑并原子保存。
- 选择文件夹只改变规则库的展示和编辑位置，**不会整库启用**，也不会自动给任何钩子绑定文件；具体使用哪个 MD 由每个钩子独立选择。
- 更换规则库后，原先的钩子绑定只有在同名文件仍存在于新库时才保留，否则自动清空。
- 保存期间输入框只读。打开文件时记录内容版本，保存时若磁盘内容已被其它程序改动会拒绝覆盖，并给出“重新加载磁盘内容”或确认“强制覆盖”的选择；切换文件、关闭编辑器或替换草稿前会确认是否放弃未保存修改。

## 配置

插件行的配置保存在 profile 的 `cordis.patch.yml`：

| 字段 | 说明 |
|---|---|
| `rulesRoot` | 规则库文件夹，必须是存在的绝对目录；未配置时默认 `$DSH_HOME/rules` |
| `agentsEnabled` | 全局 `AGENTS.md` 是否生效 |
| `hooks` | `{ "system-prompt/assemble": null \| "<相对MD路径>", "agent/pre-step": ..., "tools/post-execute": ... }` |

旧配置没有 `hooks` 时自动迁移：`rulesEnabled: true` 只映射为 `agent/pre-step: "全局规则.md"`，其余钩子为 `null`；`rulesEnabled: false` 则全部为 `null`。显式 `hooks` 存在时以逐钩子绑定为准，`rulesEnabled` 仅作为兼容字段同步为“是否有任一钩子绑定”。

## 限制

- 只管理 `$DSH_HOME/AGENTS.md`；项目里的 `AGENTS.md` / `CLAUDE.md`、用户级指令以及其它 DSH 事件仍由 DSH 自身机制独立运行。
- 关闭全局 `AGENTS.md` 会直接删除且不可恢复。
- 规则文件按 UTF-8 原样读写，不解析 Markdown、不展开引用；只有被某钩子选中的文件才会由该钩子注入，其余文件不会预读或常驻。
- HTTP 接口仅注册在当前已认证的 DSH Host 上，没有匿名路由。
- 外部并发修改保护只覆盖通过本页面打开的规则与 `AGENTS.md`。
