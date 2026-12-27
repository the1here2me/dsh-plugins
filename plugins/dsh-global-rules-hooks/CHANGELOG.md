# Changelog

## [1.2.1] - 2026-12-27

### Changed

- Verified compatibility with DSH 0.4.0-rc.1: the real `agent/pre-step`, `system-prompt/assemble` and `tools/post-execute` hook contracts, settings/config editor and web route APIs are unchanged. Updated `engines.dsh` to `^0.4.0-rc.1`.

## [1.2.0] - 2026-12-20

### Changed

- Renamed the settings page to **规则配置** and moved all long explanations into a circle-exclamation info popup; the page itself is now controls only.
- Replaced the Claude Code `UserPromptSubmit` naming with real DSH Cordis hooks: `agent/pre-step` keeps the original per-direct-user-message injection, `system-prompt/assemble` adds the selected MD as prompt context, and `tools/post-execute` attaches it as `additionalContexts` after tool results.
- Each hook independently selects one Markdown file from the rule library (or Off). Existing `rulesEnabled` configs migrate only to `agent/pre-step: 全局规则.md`; other hooks start Off.
- Rule library selection now uses DSH's native folder picker. It only lists and edits Markdown files; it never enables the whole folder or auto-binds files to hooks. Invalid bindings clear when the library root changes.
- Rule library files no longer show explanatory injection tags; hook-to-file assignment lives only in the hooks controls.
- Updated the installed local profile to load this repository package (`dsh-global-rules-hooks`) instead of the old `@local` development copy, and aligned the client module id with the package name.
- Unified text input/select focus styling to a thin pale-blue border in light theme and a thin pale-white border in dark theme; removed the thick dark focus outline in both rule configuration and workspace dialogs.
- Removed the "设置已应用并生效。" success banner after saving settings, so toggling no longer inserts a sticky notice or squeezes the page; errors are still shown.
- Hook rule selection now opens a modal tree dialog instead of an inline dropdown: folders expand, MD files and “Off” use single-select radio controls, and the binding changes only after clicking Confirm.

## [1.1.0] - 2026-12-20

### Changed

- **Breaking:** turning the global `AGENTS.md` switch off now deletes `$DSH_HOME/AGENTS.md` immediately, with no backup and no restore path. Any legacy `AGENTS.disabled.md` is removed as well.
- Turning the switch on now creates an empty `AGENTS.md` when missing; existing content is kept. Turning it on again after a hard delete creates a new empty file instead of restoring old content.
- Both enable and disable ask for confirmation in the settings UI. Editing is available only while enabled.
- The default rule-library root is now portable (`$DSH_HOME/rules`); no personal absolute path ships in the package. Existing profiles with an explicit `rulesRoot` keep their configured path.
- Fixed the public bundle patch row to reference the published package name `dsh-global-rules-hooks`.

## [1.0.0] - 2026-12-20

### Added

- Settings page **全局规则与 Hooks**: injection scope overview, per-message global-rule injection toggle, independent native global `AGENTS.md` toggle, and rule-library viewer/editor.
- Injects only `全局规则.md` once per direct user message; `service-rule/` details are linked and loaded on demand, not injected or preloaded.
- Atomic rule/AGENTS.md saves, stale-content version checks (409 conflict + reload/overwrite choices), unsaved-change confirmation, read-only textarea while saving, localized zh/en UI, theme tokens, keyboard/focus handling.
- Offline regression tests and release packaging for GitHub Releases.

### Install

- GitHub: `github:the1here2me/dsh-plugins#path:/plugins/dsh-global-rules-hooks`
