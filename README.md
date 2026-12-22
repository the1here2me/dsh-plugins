# the1here2me / dsh-plugins

DeepSeek Harness (DSH) 插件集合。

## 插件列表

| 插件 | 版本 | 说明 | 目录 |
|---|---|---|---|
| `dsh-global-rules-hooks` | [v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0) | 规则配置：管理全局 `AGENTS.md`、规则库，并为真实 DSH 钩子（`agent/pre-step`、`system-prompt/assemble`、`tools/post-execute`）分别选择 Markdown 规则文件。 | [`plugins/dsh-global-rules-hooks`](plugins/dsh-global-rules-hooks) |
| `dsh-workspace-tree` | v1.5.1 | 两级工作区文件树、多目录绑定、会话页签与最小化；原生右键菜单支持目录/文件「复制完整路径」、文件「打开所在文件夹」、目录重绑定和会话「更换目录」选择器（仅更新插件会话目录归属记录）；持久化会话目录记录与页签布局（顺序/最小化/全部关闭），支持旧根别名、目录丢失重新定位与离线迁移；页签只在会话主视图显示、切到任意插件主页面自动隐藏、返回会话重新绑定原生标题栏，固定宽度并在侧栏挤压时立即溢出收纳，溢出折叠框内右键时折叠框保持可见且原生菜单叠在其上方正常操作；顶部页签（含折叠框）及左侧会话列表/归档条目右键可调用 DSH 官方能力重命名会话；悬浮会话列表贴随对应计数滚动；当前会话所属具体目录保持淡灰底并随页签切换静默更新、不自动滚动，标题栏新增定位按钮按需展开目录树并滚动到该行；直接归属计数紧跟名称显示、缺失目录红行显示、成功操作静默、滚动条槽位预留、前台活动页签 30% 蓝色聚焦底。 | [`plugins/dsh-workspace-tree`](plugins/dsh-workspace-tree) |
| `dsh-relay-proxy`（中转代理） | [`2.2.1`](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-relay-proxy%402.2.1) | 插件自带本地 HTTP 中转服务（仅监听回环，端口可配置，默认18900；运行中锁定，先停止再改端口），随 DSH/插件启停并支持控制台启动、停止、删除；守护进程使用系统临时目录作为工作目录，不锁住插件安装目录；设置页可选择 Anthropic（Messages）或 OpenAI（Chat Completions）转发适配。Anthropic 模式修正包含缓存的 usage 与 pi-ai 假超窗；OpenAI 模式保持标准 `prompt_tokens` 并适配缓存明细与 `/v1` 路径。公开包不含真实地址或密钥。 | [`plugins/dsh-relay-proxy`](plugins/dsh-relay-proxy) |

## 安装

被 dshmarket 收录后，可在 DSH 的 **插件 → 发现 / 插件市场** 搜索对应插件名一键安装。

也可以使用各版本 GitHub Release 的预构建 `.tgz`（当前：[dsh-global-rules-hooks v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0)、[dsh-workspace-tree v1.4.3](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.4.3)、[dsh-relay-proxy v2.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-relay-proxy%402.2.0)），或在 DSH 的 **插件 → 添加插件** 中填入下面的 GitHub 地址安装（需要本机 Git / pnpm）：

```text
github:the1here2me/dsh-plugins#path:/plugins/dsh-global-rules-hooks
github:the1here2me/dsh-plugins#path:/plugins/dsh-workspace-tree
github:the1here2me/dsh-plugins#path:/plugins/dsh-relay-proxy
```

## 目录结构

```text
deepseek-harness-plugins/
├─ .gitignore
├─ LICENSE
├─ README.md
└─ plugins/
   ├─ dsh-global-rules-hooks/
   │  ├─ package.json
   │  ├─ index.js
   │  ├─ client.js
   │  ├─ cordis.patch.yml
   │  ├─ locale/
   │  ├─ icon.svg
   │  ├─ test/
   │  ├─ README.md
   │  ├─ CHANGELOG.md
   │  └─ LICENSE
   ├─ dsh-relay-proxy/
   │  ├─ package.json
   │  ├─ index.js
   │  ├─ client.js
   │  ├─ relay-daemon.mjs
   │  ├─ usage.js
   │  ├─ cordis.patch.yml
   │  ├─ locale/
   │  ├─ test/
   │  ├─ README.md
   │  ├─ CHANGELOG.md
   │  └─ LICENSE
   └─ dsh-workspace-tree/
      ├─ package.json
      ├─ index.js
      ├─ client.js
      ├─ relocate.js
      ├─ session-directories.js
      ├─ session-migrate.mjs
      ├─ offline-migrate.mjs
      ├─ cordis.patch.yml
      ├─ locale/
      ├─ icon.svg
      ├─ test/
      ├─ README.md
      ├─ CHANGELOG.md
      └─ LICENSE
```

## 许可

[MIT](LICENSE)
