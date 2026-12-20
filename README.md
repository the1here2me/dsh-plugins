# the1here2me / dsh-plugins

DeepSeek Harness (DSH) 插件集合。

## 插件列表

| 插件 | 版本 | 说明 | 目录 |
|---|---|---|---|
| `dsh-global-rules-hooks` | [v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0) | 规则配置：管理全局 `AGENTS.md`、规则库，并为真实 DSH 钩子（`agent/pre-step`、`system-prompt/assemble`、`tools/post-execute`）分别选择 Markdown 规则文件。 | [`plugins/dsh-global-rules-hooks`](plugins/dsh-global-rules-hooks) |
| `dsh-workspace-tree` | [v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.2.0) | 两级工作区文件树：一个命名工作区可绑定多个目录，实时同步并独立滚动；支持会话页签与最小化、溢出菜单和顺序调整，会话计数与悬浮列表、归档、复制会话 ID、文件右侧预览，以及新建会话/文件夹和删除。 | [`plugins/dsh-workspace-tree`](plugins/dsh-workspace-tree) |
| `dsh-relay-proxy`（中转代理） | `1.0.0` | 在 DSH 设置 → 中转代理中自行填写 **官网地址** 与 **API 地址**；官网仅作本地标识，API 地址用于匹配本机 provider 的 `baseURL`。`llm/stream` 中间件只修正匹配中转返回 usage 的缓存重复计量，恢复上下文压力与缓存命中率，不修改压缩阈值；公开包不含任何协议地址或密钥。 | [`plugins/dsh-relay-proxy`](plugins/dsh-relay-proxy) |

## 安装

被 dshmarket 收录后，可在 DSH 的 **插件 → 发现 / 插件市场** 搜索对应插件名一键安装。

也可以使用各版本 GitHub Release 的预构建 `.tgz`（当前：[dsh-global-rules-hooks v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-global-rules-hooks%401.2.0)、[dsh-workspace-tree v1.2.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-workspace-tree%401.2.0)、[dsh-relay-proxy v1.0.0](https://github.com/the1here2me/dsh-plugins/releases/tag/dsh-relay-proxy%401.0.0)），或在 DSH 的 **插件 → 添加插件** 中填入下面的 GitHub 地址安装（需要本机 Git / pnpm）：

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
