# 中转代理（dsh-relay-proxy）

DeepSeek Harness 的通用中转代理 usage 归一化插件。**官网地址和 API 地址全部由你在设置中填写**；插件包不含任何真实地址、内置主机指纹、provider 别名、API Key 或压缩阈值覆盖。

## 设置里填写两项地址

打开 **DSH 设置 → 中转代理**：

| 字段 | 用途 |
|---|---|
| **官网地址** | 仅作为本地标识保存；不参与请求匹配，插件不会访问它。 |
| **API 地址** | 用于匹配 DSH provider 当前实际生效的 `baseURL`；只有匹配的中转返回 usage 会被修正。 |

- 两项都填写完整有效的地址（包含协议，不含账号密码）才能保存。
- 两项都留空即可停用；只填一项会被拒绝。
- 保存后即时生效，无需重启；页面显示当前实际匹配的 provider 数量。
- 两项只保存在本机 DSH profile，由设置页写入，不进入插件源码或发布包。

## 如何识别要处理的中转

插件不按 provider 名、模型名、官网域名或相似子域猜测。

1. 每次模型调用读取你保存的 **API 地址**。
2. 读取 DSH 当前生效的 provider settings，取得每个 provider 实际配置的 `baseURL`。
3. 比较协议、域名和有效端口；只有与 **API 地址** 匹配才处理。
4. **官网地址** 不参与匹配，也不会覆盖或自动替换 API 地址；DSH provider 必须实际指向你填写的 API 地址。
5. 其他 provider 即使名称相同或指向同一官网域名，也原样放行；设置缺失或无法读取时 fail-closed。

## 返回数据如何处理

- 注册 Host `llm/stream` 中间件，只包装匹配 API 地址的中转模型流。
- 部分 Anthropic 兼容中转在提示词输入的缓存命中场景下，会把已缓存读取/写入包含在 `inputTokens` 中，同时又单独返回 `cacheReadTokens` / `cacheWriteTokens`；DSH 要求这三个桶互不重叠。
- 插件在流结束的 `usage` 块中扣除 `inputTokens` 已包含的缓存读取/写入，保留缓存桶本身，并同步修正 `totalTokens`。
- 修正后未缓存输入、缓存读取、总输入、总 token 与缓存命中率恢复一致，避免上下文压力虚高造成反复自动压缩。
- 同时修复 pi-ai 的误判超窗：pi-ai 在插件处理前会拿原始 `input + cacheRead` 检查静默溢出，导致正常结束的最终回答被误标 `context overflow`。插件仅在原始值越过配置窗口、归一化后的真实提示词未越窗且确实有输出时，把该合成错误恢复为正常 `stop`；真实溢出和 provider 返回的超窗错误不改。
- 不改模型正文、思考内容、工具调用、消息或历史；不修改 DSH 压缩阈值、重试策略或其他 provider 配置；对无缓存或本就互不重叠的 usage 直接透传。

## 安装、升级与装卸

- 在 DSH 中从插件仓库安装本包，或安装 Release 附件压缩包；安装后在设置中填写自己的两项地址即可。
- 禁用或卸载后监听器与设置路由随之撤回；重新安装后再次填写地址即可使用。
- 已写入日志的旧 usage 不会回写；下一次成功响应使用修正后的值。
- `dsh-relay-proxy` 是原单一服务专用包的通用替代版，技术包名与旧版不同。

## 隐私与限制

- 公开源码、文档、测试与最终发布包均不包含任何真实协议地址、真实域名或密钥；示例与测试只用保留的占位域名或动态拼接。
- 两个地址由用户本机填写；插件只读取 DSH 的 provider settings 用于匹配，不读取密钥，不发网络请求，不记录完整请求或用户提示词。
- 针对返回 usage 中 `inputTokens` 包含缓存子集的兼容中转；该中转若修复 usage 口径，防御性判断仍会透传，不重复扣除。
- 验证环境：DSH Desktop `0.3.0-rc.4`。

## 开发测试

在插件目录运行：

```text
node --check index.js
node --check client.js
node --check usage.js
npm test
npm pack --ignore-scripts --dry-run --json
```

## 许可

[MIT](LICENSE)
