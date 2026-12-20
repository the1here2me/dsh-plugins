# the1here2me / dsh-plugins

DeepSeek Harness (DSH) 插件集合。

## 插件列表

| 插件 | 版本 | 说明 | 目录 |
|---|---|---|---|
| `dsh-global-rules-hooks` | [v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0) | 规则配置：管理全局 `AGENTS.md`、规则库，并为真实 DSH 钩子（`agent/pre-step`、`system-prompt/assemble`、`tools/post-execute`）分别选择 Markdown 规则文件。 | [`plugins/dsh-global-rules-hooks`](plugins/dsh-global-rules-hooks) |
| `dsh-workspace-tree` | [v1.3.28](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.3.28) | 两级工作区文件树、多目录绑定、会话页签与最小化；原生右键菜单支持目录「复制完整路径」和文件「复制完整路径 / 打开所在文件夹」，成功操作静默不挤压布局；预留滚动条槽位防止工作区抖动；页签在窗口前台时显示 30% 透明蓝色聚焦底，悬停及失焦选中为浅灰，全部关闭后重启不自动打开空白会话；支持目录丢失重新定位、更换工作区/会话目录与离线迁移。 | [`plugins/dsh-workspace-tree`](plugins/dsh-workspace-tree) |
| `dsh-relay-proxy`（中转代理） | [`2.2.0`](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-relay-proxy%402.2.0) | 插件自带本地 HTTP 中转服务（仅监听回环，端口可配置，默认18900；运行中锁定，先停止再改端口），随 DSH/插件启停并支持控制台启动、停止、删除；设置页可选择 Anthropic（Messages）或 OpenAI（Chat Completions）转发适配。Anthropic 模式修正包含缓存的 usage 与 pi-ai 假超窗；OpenAI 模式保持标准 `prompt_tokens` 并适配缓存明细与 `/v1` 路径。公开包不含真实地址或密钥。 | [`plugins/dsh-relay-proxy`](plugins/dsh-relay-proxy) |

## 安装

被 dshmarket 收录后，可在 DSH 的 **插件 → 发现 / 插件市场** 搜索对应插件名一键安装。

也可以使用各版本 GitHub Release 的预构建 `.tgz`（当前：[dsh-global-rules-hooks v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0)、[dsh-workspace-tree v1.3.28](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.3.28)、[dsh-relay-proxy v2.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-relay-proxy%402.2.0)），或在 DSH 的 **插件 → 添加插件** 中填入下面的 GitHub 地址安装（需要本机 Git / pnpm）：

```text
github:the1here2me/dsh-plugins#path:/plugins/dsh-global-rules-hooks
github:the1here2me/dsh-plugins#path:/plugins/dsh-workspace-tree
github:the1here2me/dsh-plugins#path:/plugins/dsh-relay-proxy
```

## 目录结构

```text
dsh-plugins/
├─ LICENSE
├─ README.md
└─ plugins/
   ├─ dsh-global-rules-hooks/
   └─ dsh-workspace-tree/
      ├─ package.json
      ├─ index.js
      ├─ client.js
      ├─ cordis.patch.yml
      ├─ locale/
      ├─ icon.svg
      └─ test/
```

## 许可

[MIT](LICENSE)
