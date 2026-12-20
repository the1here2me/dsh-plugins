# Changelog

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
