# the1here2me / dsh-plugins

DeepSeek Harness (DSH) 插件集合。

## 插件列表

| 插件 | 版本 | 说明 | 目录 |
|---|---|---|---|
| `dsh-global-rules-hooks` | [v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0) | 规则配置：管理全局 `AGENTS.md`、规则库，并为真实 DSH 钩子（`agent/pre-step`、`system-prompt/assemble`、`tools/post-execute`）分别选择 Markdown 规则文件。 | [`plugins/dsh-global-rules-hooks`](plugins/dsh-global-rules-hooks) |
| `dsh-workspace-tree` | [v1.3.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.2.0) | 两级工作区文件树：一个命名工作区可绑定多个目录，实时同步并独立滚动；支持会话页签与最小化、溢出菜单和顺序调整，会话计数与悬浮列表、归档、复制会话 ID、文件右侧预览，以及新建会话/文件夹和删除。 | [`plugins/dsh-workspace-tree`](plugins/dsh-workspace-tree) |
| `dsh-relay-proxy`（中转代理） | `2.1.1` | 插件自带本地 HTTP 中转服务（仅监听回环，端口可配置，默认18900；运行中锁定，先停止再改端口），随 DSH/插件启停并支持控制台启动、停止、删除；模型配置保持原密钥，仅把请求地址改为本地，服务在 HTTP/SSE 层直接修正 usage，解决缓存重复计量、反复压缩与 pi-ai 假超窗。路由状态按动态本地端口匹配。公开包不含真实地址或密钥。 | [`plugins/dsh-relay-proxy`](plugins/dsh-relay-proxy) |

## 安装

被 dshmarket 收录后，可在 DSH 的 **插件 → 发现 / 插件市场** 搜索对应插件名一键安装。

也可以使用各版本 GitHub Release 的预构建 `.tgz`（当前：[dsh-global-rules-hooks v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0)、[dsh-workspace-tree v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.2.0)、[dsh-relay-proxy v2.1.1](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-relay-proxy%402.1.1)），或在 DSH 的 **插件 → 添加插件** 中填入下面的 GitHub 地址安装（需要本机 Git / pnpm）：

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
