# Changelog

## [2.2.2] - 2026-12-27

### Changed

- Verified compatibility with DSH 0.4.0-rc.1: `llm/stream`, settings/config editor, schema config and local web settings route contracts are unchanged. Updated `engines.dsh` to `^0.4.0-rc.1`.
- Offline tests normalize CRLF when reading `cordis.patch.yml` in the patch-shape assertion.

## [2.2.1] - 2026-12-21

### Fixed

- The relay child now uses the OS temporary directory as its working directory instead of the plugin directory. On Windows a running child's working directory is a directory handle that blocks pnpm from renaming or replacing `node_modules/dsh-relay-proxy` while installing other plugins, which could leave the package directory empty and the plugin missing. Port, protocol, IPC lifetime, credentials handling and usage normalization are unchanged.

## [2.2.0] - 2026-12-20

### Added

- Settings now include a protocol adapter dropdown: Anthropic (Messages) or OpenAI (Chat Completions). The selected mode is persisted in the local profile, passed to the relay child, shown by health/state, and changing it while running restarts the local service.

### Changed

- Anthropic mode keeps the existing disjoint-bucket correction for inclusive `input_tokens`. OpenAI mode never subtracts from `prompt_tokens`; it only fills `prompt_tokens_details.cached_tokens` from DeepSeek-native cache counters when the standard field is absent.
- OpenAI mode maps unversioned `/chat/completions`, `/completions`, `/responses`, and `/models` to the upstream `/v1` routes and avoids duplicating `/v1` when the saved API address already includes it.
- Direct `llm/stream` middleware normalization is limited to Anthropic mode; OpenAI usage is already reported in the shape pi-ai consumes, avoiding double normalization.

## [2.1.1] - 2026-12-20

### Fixed

- Lock the local service port while the relay process is running. The settings input is disabled while running, and the Host route rejects port changes until Stop is pressed.
- After stopping, the user can edit and save the port, then start the service on the new port and update the DSH model request address to that same port.

## [2.1.0] - 2026-12-20

### Changed

- Removed hard-coded service port matching. The loopback port is now a live setting (`servicePort`, default `18900`, valid `1024–65535`); changing it while the service is wanted automatically restarts the child on the new port.
- Route status, health URL, and provider matching are derived from the configured local endpoint, not a fixed literal address. The daemon receives the port through its environment from the plugin configuration.
- Bind address deliberately remains loopback-only for credential safety.

## [2.0.1] - 2026-12-20

### Fixed

- Settings status now distinguishes **local service mode** from the legacy direct mode. It counts providers whose `baseURL` points at the loopback relay and shows active only when the service is running.
- A local-service route is no longer reported as "no provider matches API address"; that message is reserved for a genuinely unmatched route.
- The API address remains the upstream target only. DSH/pi-ai cache-hit statistics need no extra endpoint filter because the HTTP relay normalizes usage before it reaches DSH; other providers contribute already-correct usage.

## [2.0.0] - 2026-12-20

### Added

- Plugin-owned local HTTP API relay at loopback port `18900`, implemented by `relay-daemon.mjs` inside the plugin directory.
- Host starts the child process through DSH's bundled Node/Electron runtime when the plugin loads or DSH opens. A private IPC channel is the lifetime lease: plugin unload/reload, explicit stop, or DSH exit closes the listener and terminates the child. No Windows service, login task, or out-of-plugin files are registered.
- Settings console APIs and controls for start, stop, and delete (disable auto-start). Deleting a service stops it and disables automatic startup; uninstalling the plugin removes all code.
- Streaming SSE and non-streaming JSON responses normalize Anthropic-compatible usage before DSH/pi-ai records or checks it. DSH model credentials are forwarded from incoming request headers only; they are never read from disk, stored, or logged.

## [1.0.1] - 2026-12-20

### Fixed

- Repair a second-order false overflow from pi-ai's pre-middleware silent-overflow check. For normal `stop` responses pi-ai compares its raw inclusive `input + cacheRead` against the configured context window before Relay Proxy can normalize the terminal usage chunk.
- The stream wrapper now tracks the raw and normalized terminal usage, resolves the matched provider/model's configured context window from live DSH settings, and restores the synthetic `pi-ai detected context overflow` finish to `stop` only when the raw doubled prompt exceeded the window, the normalized prompt fits, and actual output was produced.
- Real provider-reported overflow, real post-normalization overflow, missing context-window metadata, and other errors remain unchanged.

## [1.0.0] - 2026-12-20

### Added

- New generic package identity **dsh-relay-proxy**, displayed as **中转代理 / Relay proxy**, replacing the former single-service-specific plugin.
- Settings page under **设置 → 中转代理** with two user-controlled fields: **官网地址** (`websiteUrl`) and **API 地址** (`apiUrl`).
- Both fields are validated together through the authenticated Host settings route and saved live through the DSH config editor.
- Live status reports how many provider routes currently match the entered API address.

### Changed

- Route matching now uses only the user-entered **API 地址** compared with each provider's live `baseURL`; scheme, hostname, and effective port must match exactly.
- Removed the former `www.` / `api.` alias normalization and every built-in hostname, host fingerprint, provider alias, model id, and endpoint.
- The **官网地址** is stored only as a local identifier. It is never requested, never used to relax API matching, and never substituted for the API address.
- Leftover usage buckets are normalized before DSH records them, restoring pressure, uncached input, total input, and cache-hit statistics without changing compaction settings.

### Privacy

- Public source, documentation, metadata, and release package contain no real protocol addresses, hostnames, or credentials.
- Both addresses live only in the user's local DSH profile and are entered through Settings.
