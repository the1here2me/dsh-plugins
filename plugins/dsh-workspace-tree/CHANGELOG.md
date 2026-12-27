# Changelog

## [1.6.0] - 2026-12-27

### Changed

- Adapted to DSH 0.4.0-rc.1 workspace environments. The removed `Workspace.path` is replaced by `workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)` for migration, directory matching, binding, pruning, relocation registration and orphan cleanup; the old `.path` is only a compatibility fallback.
- Client injects the new `workspaces` service and reads `ctx.workspaces.list` for default-workspace session routing, with the old `uiWorkspace.workspaces` fallback; clearing the session falls back to `ctx.layout.selectPanel(null)` when `clearMain` is unavailable.
- Updated `engines.dsh` to `^0.4.0-rc.1`, added `@deepseek-ai/dsh-api-workspace-controller` client prefetch metadata, and added an offline regression fixture using only environment-based workspaces without `Workspace.path`.

## [1.5.6] - 2026-12-24

### Changed

- The overflow chevron and its hidden-tabs popup now list only visible tabs horizontally clipped by the tab strip. Tabs minimized to the background with `×` remain in the background and can be restored from the workspace tree; they no longer appear in the overflow menu and no longer make the chevron show when the strip is not full.

## [1.5.5] - 2026-12-24

### Fixed

- The hidden-tab restore popup no longer flashes open and immediately closes when the only hidden tabs are tabs minimized with `×` (no horizontal overflow). Its close condition now follows the same `hiddenIds` set used to render the chevron: minimized tabs or horizontally clipped tabs. Clicking the chevron with minimized tabs present keeps the list open so those tabs can be restored; it closes only when no hidden tabs remain.

## [1.5.4] - 2026-12-23

### Fixed

- Running session tab badges now keep pulsing even when the system has animation effects disabled and reports `prefers-reduced-motion: reduce`. The reduced-motion override that set `animation:none` is no longer active, so visible tabs, hidden-tab menu rows and the overflow chevron all use the same opacity-only pulse as intended.

## [1.5.3] - 2026-12-22

### Added

- Running session tabs now keep their short trailing mode label (标准/创造/PTC/聊天/极简 etc., without the “模式” suffix) and paint a larger rounded brand-blue background behind it with a `::before` layer. The label keeps its original layout box and typography, so titles are not squeezed; the pulse animates opacity only (no scale transform), and reduced-motion users get the same badge without animation. The same shared badge appears in every row of the hidden-tabs menu, which now lists both horizontally clipped tabs and tabs minimized to the background; the overflow chevron itself pulses with the same tinted background whenever any hidden tab is running.
- Native New Session actions that omit a workspace (top-left titlebar button, new-session shortcut and similar callers) now always open the **默认工作区** workspace. If it does not exist, the Host creates it, binds `<DSH_HOME>/workspace` and registers the native workspace directory; a workspace already owning that directory is reused, an empty 默认工作区 gains the default directory, and explicit workspace choices plus folder-tree New Session actions keep their selected directory.

## [1.5.2] - 2026-12-21

### Added

- The native top-tab context menu now offers **Close other tabs** and **Close all tabs**. Close other tabs keeps only the right-clicked tab and activates it when needed; close all clears tab records, closes the overflow list, clears the main view and persists closed-all so restart does not auto-create a blank tab. Neither action deletes DSH sessions or history or stops running agents.

### Fixed

- Returning from another plugin's main panel to a conversation no longer flashes the native conversation header. The tab bar keeps its last measured geometry while hidden and measures synchronously in `useLayoutEffect` before paint; `ResizeObserver` and `requestAnimationFrame` still handle later size changes.

## [1.5.1] - 2026-12-21

### Fixed

- The active-directory gray highlight now follows DSH's actual current main binding (`ctx.uiSession.adapter.current`), instead of taking the first session with `retainedBy.mainView > 0`. Switching top tabs silently moves the gray background to the newly displayed session's directory with no automatic expand, list refresh, or scrolling; the locate button remains the only action that expands/scrolls to reveal a hidden or collapsed directory.

## [1.5.0] - 2026-12-21

### Added

- Right-click rename for sessions in the native `workspaceTree.tab` menu (visible tabs and overflow entries) and the `workspaceTree.session` menu (sidebar hover lists and archived rows). The plugin dialog calls DSH's official session rename path through `ctx.sessions.using(...).binding.session.rename`, so titles update in DSH's own session state without rewriting session files.
- A locate button beside refresh and add-workspace in the workspace header. It finds the conversation currently shown in the main view, expands the owning workspace and any collapsed ancestor folders, loads missing directory listings, and scrolls the exact directory row into view.
- The exact directory recorded for the active session keeps a subtle gray background while a conversation is displayed; subdirectories and ancestors are not highlighted.

### Fixed

- Hover session-list positioning now follows the actual count element. It recomputes on directory scrolling, viewport changes, and popup content resizing instead of keeping stale viewport coordinates from when the list first opened.

## [1.4.7] - 2026-12-21

### Fixed

- Right-clicking an overflow tab now keeps the overflow popup visible alongside DSH's native context menu instead of hiding the popup while the menu is open. The popup remains mounted to preserve the focused trigger anchor; its z-index is lowered from 10010 to 1090 so DSH's native menu portal at 1100 renders above the still-visible popup. A native-menu action still closes the popup, while dismissing the native menu leaves the popup open for normal outside-click or chevron-toggle closing.

## [1.4.6] - 2026-12-21

### Fixed

- Right-clicking a tab inside the overflow dropdown no longer makes the dropdown vanish without a usable menu. DSH's native context menu closes itself when its focused trigger is unmounted, so the overflow popup now stays mounted and `visibility:hidden` while that menu is open, then resets when the menu action is selected or the popup is reopened/closed. Visible-tab right-click behavior is unchanged.

## [1.4.5] - 2026-12-21

### Fixed

- Top session tabs now hide whenever a non-conversation main panel is selected, including any plugin page, by following DSH's native `layout.panelInfo.activePanelId` instead of matching individual plugins. Returning to the conversation clears the stale header measurement and rebinds the ResizeObserver to the newly mounted native header, restoring the tab strip and its preserved order/minimized state.
- Session tabs keep a fixed 170px width instead of shrinking to 80px, so narrowing either sidebar immediately moves clipped tabs into the overflow chevron menu rather than squeezing them.

## [1.4.4] - 2026-12-21

### Changed

- Running/total session counts now follow the workspace, directory, or folder name inline (for example `周报 0-1`) instead of being pushed to the far right edge of the row, where long names could hide them. The count value and its hover/click session list are unchanged; archived rows and the archived toggle keep their previous right-aligned layout.

## [1.4.3] - 2026-12-21

### Fixed

- An explicit per-session directory record that still points at an existing directory inside a bound root now wins over root aliases. Previously an old alias from a nested root (for example `...\deepseek-plugin\rag` back to its parent) silently re-mapped every successful relocation to that child back to the parent on the next refresh. Aliases still apply when no valid explicit record exists, and root rebinding continues to remap records explicitly.

## [1.4.2] - 2026-12-21

### Fixed

- Open tab layout now persists in `<DSH_HOME>/workspace-tree/tabs-state.json` (`order` and `minimized`, alongside `closedAll`) and is restored when the client plugin remounts after hot reload or page refresh. Temporarily missing sessions are no longer pruned from the saved tab list immediately; ids are removed only after remaining absent for 5 seconds.
- Existing-session **Change directory** right-click action restores the workspace directory picker and immediate plugin record update (running or top-tab-open sessions remain protected). This is a metadata-only workspace-tree directory/grouping change; DSH's native immutable session cwd is not rewritten.

## [1.4.1] - 2026-12-21

### Fixed

- Closing all tabs now survives restart: unrelated pointer or keyboard activity only marks a pending release, and `closedAll` is cleared only after that input actually opens a non-null session. Automatic startup blank views continue to be cleared and are never added as tabs.
- Existing-session **Change directory** no longer writes a display-only directory record while DSH keeps the original cwd. DSH treats the session header cwd as immutable and exposes no in-place relocation API, so the action now refuses explicitly without touching records, history, artifacts or pending jobs, and tells the user to create a new session in the target folder.

## [1.4.0] - 2026-12-21

### Added

- Durable per-session directory records in `<DSH_HOME>/workspace-tree/session-directories.json`, plus explicit old-root → new-root aliases. The tree groups and counts sessions by this plugin-owned record while DSH session headers and event files remain untouched.
- Right-click **Rebind directory** is available on every bound root, including existing ones, and uses DSH's native folder picker. Rebound sessions are rebased to the new root; missing relative subdirectories and unambiguously matching stale roots fall back to the root. An unambiguous `<new DSH_HOME>/<old folder name>` move is detected automatically as a metadata-only rebind.
- Session **Change directory** now takes effect immediately after confirmation: the selected folder gets the session record and the tree refreshes without restarting DSH or running an offline script. Obsolete legacy offline jobs for that session are cleared automatically; running or top-tab-open sessions remain protected.
- The Change directory picker uses custom theme-aware rounded checkboxes with a high-contrast tick, hover/focus emphasis, and a muted dashed disabled state. Folders can be selected and expanded through their rows; checking another folder moves the single selection. The session's current recorded directory is locked and cannot be checked or submitted as its own target.

### Fixed

- Directory counts and hover/click session lists follow direct ownership only: a session appears solely under its recorded directory, both collapsed and expanded, while the top-level workspace keeps the aggregate total. Moving a session out of a directory removes it from that directory's count/list immediately.
- Missing or unreadable directories are shown by red rows (name, chevron, icon, count) without inline Chinese error text that could change layout. A DSH session-list source-header conflict degrades to read-only persistence snapshots instead of failing the entire workspace.
- Workspace titles use a uniform 13px regular weight for Chinese and Latin names.

### Tests

- Offline regression coverage for directory records and aliases, metadata-only root/home rebinds, conflict-tolerant listing, immediate session switching, stale queue cleanup, direct-ownership grouping, locked current-directory selection, custom checkbox styling, and native-picker interaction.

## [1.3.28] - 2026-12-20

### Changed

- Suppress all successful action notices in the workspace tree. Copy-path, open-folder, archive, create, rename and other successful right-click operations no longer insert a notice row, so the scroll area height and directory layout never jump. Real errors remain visible.

## [1.3.27] - 2026-12-20

### Added

- File rows now use a native `workspaceTree.file` context menu with **Copy full file path** and **Open containing folder**. Copy uses the existing clipboard API/DOM fallback and reports success/failure. Open resolves and validates the file on the Host, then opens only its parent directory in the desktop file manager; it never launches the file itself.

## [1.3.26] - 2026-12-20

### Fixed

- Use DSH's actual blue accent token `--dsw-alias-state-business-primary` for the focused active-tab background. The previous `--dsw-alias-brand-primary` token resolves to a neutral bluish-gray, which is why the tab stayed gray even when the focused class applied.

## [1.3.25] - 2026-12-20

### Fixed

- Initialize the tab foreground state as focused instead of trusting `document.hasFocus()` during an Electron hot reload or background load. A frontmost DSH window now renders the active tab blue immediately; actual window blur or a hidden document switches it back to gray.

## [1.3.24] - 2026-12-20

### Fixed

- Focused-tab blue now depends on the selected tab and whether the DSH window is in the foreground, not on the composer or `document.activeElement`. Clicking the active tab itself no longer removes the blue highlight; its own focus is still inside the focused window.
- Removed text-input focus listeners that made the blue state practically unreachable. Window blur, refocus and visibility changes remain tracked and cleaned up.

## [1.3.23] - 2026-12-20

### Fixed

- Reserve the workspace tree scrollbar gutter with `scrollbar-gutter: stable` on `.wt-scroll`, preventing directory rows and right-aligned counts from shifting horizontally when a classic scrollbar appears or disappears.

### Changed

- Increase the focused active session-tab blue tint from 14% to 30% translucent theme blue for a clearer tech-style highlight.

## [1.3.22] - 2026-12-20

### Fixed

- Closing/minimizing the last visible session tab now persists an explicit `closedAll` preference in the plugin state under DSH_HOME, surviving DSH restarts even though the Web origin port changes each launch.
- On startup the tab strip waits for that preference. When `closedAll` is true, DSH's automatically restored/created blank main view is dismissed with `clearMain()` and never added as a tab. No blank session window or tab is created by the plugin.
- Any real pointer/keyboard input or an explicit workspace-tree open/new-session request clears the preference, so intentionally opening a session or using DSH's native New session afterwards works normally. Failed preference loads fail open without blocking normal tabs.

## [1.3.21] - 2026-12-20

### Changed

- Session tabs now distinguish focus precisely: unselected tabs are transparent; hover and an active tab without window/input focus use a light 8% gray tint; only the selected tab with both the DSH window focused and the native composer focused uses a translucent 14% theme-blue background.
- Composer focus tracking covers native textarea and contenteditable editors, excludes this plugin's own controls, and follows window focus/blur, document focus changes, and visibility changes with listener cleanup.

## [1.3.20] - 2026-12-20

### Fixed

- Deleting a session now also removes its DSH projection-cache JSON under `storages/session_projcache/sessions`. A live in-memory ghost can rewrite this cache; the workspace tree clears it again on plugin apply and each listing refresh while the deletion tombstone exists. Tombstones are still pruned once DSH no longer lists the session.
- Directory context-menu Copy full path is unchanged.

### Changed

- Slightly deepen the top session-tab backgrounds with theme-aware color mixing: inactive tabs use 6% of the primary label color over the base background, active tabs 13%.

## [1.3.19] - 2026-12-20

### Added

- Native directory context menu now includes Copy full path. It copies the selected directory's absolute path via the clipboard API with the existing DOM copy fallback and shows success/failure feedback.

## [1.3.18] - 2026-12-20

### Fixed

- Clean up a stale `startSessionProxy` left on the live service by an earlier hot-reloaded version: when the plugin applies and detects that marker on `ctx.uiWorkspace.startSession`, it assigns the original method from the service prototype.

## [1.3.17] - 2026-12-20

### Fixed

- Removed the experimental monkeypatch of DSH's native `uiWorkspace.startSession`. It caused the top New session button to stop responding. Native New session and its workspace dropdown are restored to stock DSH behavior. Workspace-tree right-click New session still creates directly in its selected folder; the lazy folder picker remains available for directory relocation features.

## [1.3.16] - 2026-12-20

### Fixed

- Only intercept workspace switching calls that carry both an explicit workspaceId and native options while the active session is a blank draft. Calls without options (including the top New session button) always go straight to the recovered native method.

## [1.3.15] - 2026-12-20

### Fixed

- Pin the original native `uiWorkspace.startSession` on the service under a private Symbol and always intercept relative to that function. Repeated plugin hot reloads can no longer capture an earlier proxy as “native”, which made the top New session button call a dead proxy and appear unresponsive.

## [1.3.14] - 2026-12-20

### Fixed

- Suppress hover/click popover creation while a native context menu is open. Moving the pointer from the menu onto a session-count badge no longer opens the hover list behind or over the menu.

## [1.3.13] - 2026-12-20

### Fixed

- Intercept a workspace choice only when the current main session is an unsubmitted blank draft. The first native New session click now passes through so DSH renders its blank hero and workspace dropdown; choosing a workspace there opens the filtered folder picker.

## [1.3.12] - 2026-12-20

### Fixed

- Restored right-click workspace/folder New session to create immediately in the explicitly selected directory.
- Let the native top New session button call `startSession()` without a workspace normally, so DSH's blank hero and native workspace dropdown still appear. Only calls with an explicit workspaceId are intercepted to ask for the concrete folder under that workspace.

## [1.3.11] - 2026-12-20

### Changed

- Intercept plain native New session requests at `uiWorkspace.startSession(workspaceId)`. After choosing a workspace in DSH's native dropdown, the plugin now opens the folder picker restricted to that workspace's bound directory trees; selecting a concrete folder creates and opens the session. Programmatic calls carrying a prompt are passed through unchanged.
- The workspace-tree New session actions also use the same folder picker. Native startSession is restored when the plugin unloads.

## [1.3.10] - 2026-12-20

### Changed

- The plugin's New session action now opens the lazy folder picker instead of immediately creating a session in the right-clicked folder. Choose any specific folder from all bound workspace trees; only the confirmed folder is sent to `/session/create` and opened.

## [1.3.9] - 2026-12-20

### Fixed

- Keep the hover session list mounted after a native context menu closes. While the menu is open the popover is lowered just beneath the native portal instead of becoming invisible; when the menu closes its layer is restored and a normal delayed hide runs only if the pointer is no longer over the popover.

## [1.3.8] - 2026-12-20

### Fixed

- Suppressing the hover popover while a native menu is active causes its `mouseleave` handler to schedule the 200ms hide timer. That timer now exits while a native menu is open. The popover stays mounted until the native menu closes, preventing the menu from disappearing with it.

## [1.3.7] - 2026-12-20

### Fixed

- Do not unmount the session hover popover before opening a native context menu. The popover now stays mounted and is visually suppressed while `contextMenus.active` is non-null, then closes after the native menu is dismissed. This preserves the originating interaction target and prevents both surfaces from disappearing on right-click.

## [1.3.6] - 2026-12-20

### Changed

- Top session-tab right-click now also uses DSH's native shared context menu. Move to first, move left, move right and move last are registered native contributions with disabled boundary states; the old custom tab-order popup is no longer opened.

## [1.3.5] - 2026-12-20

### Fixed

- Restored the hover popover and overflow restore popover above the application interaction layers. Lowering them globally made the pointer events land on another layer, so hover-leave closed the popover before a session could be clicked.
- Opening a native context menu from a folder, workspace or session now closes the plugin hover popover first. The native menu therefore remains visible without sacrificing hover interaction.

## [1.3.4] - 2026-12-20

### Changed

- Session-count hover card now uses DSH's native menu surface tokens (`--dsw-menu-surface-fill`, `--dsw-menu-backdrop-filter`, `--dsw-elevation-prominent`, `--dsw-radius-lg`), compact 4px padding, 34px rows, native hover fill and secondary typography.
- Top session tabs now follow the native dock tab design: borderless inactive tabs, active tag fill (`--dsw-alias-markdown-tag`), 28px height, native radius and typography, and a close control revealed on hover/focus/active instead of a permanent boxed button.

## [1.3.3] - 2026-12-20

### Fixed

- Lowered the session-count hover popover from z-index 9990 to 1090, below DSH's native menu portal at 1100, so right-click menus opened from the popover are no longer covered. The overflow restore popover was lowered from 10010 to 1080 for the same interaction.

## [1.3.2] - 2026-12-20

### Fixed

- Native context-menu contributions now consume the already-unwrapped target value. Previously they read `.value` a second time, causing a null access, the generic failure toast and no menu items.
- Verified in DSH: workspace right-click opens the native menu with Add workspace, Rename workspace and Remove workspace; Rename opens the existing dialog; Escape closes it without changes.

## [1.3.1] - 2026-12-20

### Changed

- Workspace, bound-root and session right-click actions now open DSH's shared native context menu through `ctx.contextMenus` custom target kinds and registered contributions. The custom `.wt-menu` popup is no longer opened for these interactions.
- Native menu owns styling, icon spacing, danger treatment, separators, keyboard navigation, outside-click/Escape dismissal and viewport positioning. Existing action handlers stay in the page through an internal action event bridge.

## [1.3.0] - 2026-12-20

### Added

- Bound root context menu: Change workspace (metadata only) and Relocate directory for missing roots.
- Session context menu: Change directory, refused for running or currently open/retained sessions.
- Lazy directory picker: all roots collapsed, folder-only on-demand listing, debounced directory-name search with bounded scanning and cancellation, and periodic refresh of expanded folders only.
- Missing workspace detection in state; abnormal workspace menu offers destructive purge that deletes affected idle sessions and keeps user project files. Normal workspace removal still keeps sessions.
- Offline relocation queue, pure suffix matching planner, and a backup-first executor. Only the independently decodable v4 session header frame is recompressed; event frames remain byte-for-byte unchanged.
- `offline-migrate.mjs --apply --home <DSH_HOME>` refuses to run while DSH is open and applies queued session/workspace relocations with backups and failure rollback.

### Limitations

- No NTFS junction is created. User files are never moved.
- Offline execution requires completely exiting DSH; queued work is not applied live. Old absolute paths embedded in message history are not rewritten.

## [1.2.1] - 2026-12-20

### Fixed

- Minimizing the last visible session tab now clears the main view and shows the native blank page/wallpaper instead of creating a new session. Background sessions keep running and can be restored from the workspace tree.
- Clicking a session in the workspace tree now restores its minimized tab before opening, including when it is the only/active session.
- Active-tab registration uses a layout effect, so opening a session or restoring DSH cannot paint the native conversation window before its top tab is ready.
- Deleting the active last tab also clears to the blank view rather than starting a new session.

## [1.2.0] - 2026-12-20

### Added

- In-memory session tabs above the conversation: click to switch the active session; each tab has a fixed width, elided title, visible mode badge, and its own overflow region with wheel-to-horizontal scrolling.
- Closing a tab with `×` only minimizes it; the session keeps running in the background and can be restored by clicking it in the workspace tree. Minimized tabs are not duplicated in the overflow list.
- The overflow chevron only appears when tabs are actually clipped. Its dropdown lists only hidden tabs with active highlighting, and clicking an entry switches to and scrolls it into view.
- Right-click a visible tab or an overflow entry to move it to the beginning, one position left, one position right, or the end of the non-minimized tab order.
- Closing the session context menu now waits for the menu to dismiss before opening the native delete confirmation, so the confirmation is visibly shown.

### Changed

- Removed the all-sessions running counter from the top tab strip; sidebar workspace/folder/directory counts retain their running-total display.
- Session-mode labels are localized for creation, standard, PTC, chat, and minimal presets; unknown modes show a short uppercase fallback.

## [1.1.0] - 2026-12-20

### Changed

- Session lists and counts now exclude `subagent` and `side` child conversations, so the root count matches independent conversations.
- Root workspace always shows its total; collapsed folders show subtree counts, while expanded folders hide their own count and let collapsed children carry their numbers. Files show no count.
- Sidebar restyled to match native DSH rows, typography, accent icons, plain text counts, subtle status text, and no large empty-state button.
- Right-clicking a session/folder keeps the hover list visible and pinned beside the context menu instead of dismissing it.
- Workspace roots and previously visited folders are cached, so expanding/reopening renders immediately without a loading placeholder while still refreshing in the background.
- New workspace flow asks for a custom name first, then opens the folder picker to bind its first working directory. Cancelling keeps a valid top-level workspace with zero directories.
- Workspaces are now true two-level containers: one top-level named workspace can bind multiple working directories as second-level nodes; each directory expands into its real filesystem tree. Existing single-directory DSH workspaces migrate automatically to one workspace + one directory without touching files or sessions.
- Added an explicit refresh icon beside `+` that immediately clears/rebuilds the directory cache; binding, unbinding, folder creation/deletion update or prune cache entries, and polling detects external file/folder additions and removals.
- Clicking a file opens it in DSH's native right-sidebar document preview through `sidebarRight` and a session-scoped file resource address.
- Restored native session archiving: context menu archives/unarchives sessions, an archived-count toggle shows/hides archived rows, and archived state is read from DSH's native archive set.
- Archived sessions are excluded from workspace/folder lists and counts; the bottom archived toggle now renders a real archived-session list rather than merely changing hover lists.
- Zero session counts are hidden. Bound working-directory roots keep showing their own active total even while expanded; nested folders show nonzero counts only while collapsed.
- Hover counts now also listen to pointer enter/leave for reliable hover behavior.
- Fixed Chinese/custom-name typing in new-workspace and rename dialogs: text is selected once on open instead of on every keystroke, so characters no longer overwrite each other.
- Manual refresh is silent: the refresh icon becomes a check mark for two seconds and is disabled/no-op during that state, then automatically returns to the refresh icon. Removed the success toast entirely.
- Workspace list now measures its available height inside the host sidebar and uses an isolated two-axis scroll container. Native navigation and the workspace header stay fixed; deep/long names are no longer ellipsized and can be revealed with horizontal scrolling.
- Successful session deletion is now silent as well: the confirmation dialog remains, but the extra completion toast was removed; failures still show their error.
- Workspace dialog inputs now use a thin pale-blue focus border in light theme and a thin pale-white border in dark theme instead of the thick dark outline.
- Session context menus now include **Copy session ID**, which writes the full session id to the system clipboard for easy reference; available for both active and archived sessions.

## [1.0.0] - 2026-12-20

### Added

- New `dsh-workspace-tree` bundle that replaces only the sidebar workspace browser with folder-bound project trees.
- Add workspaces by picking a directory; rename or remove registrations without deleting files or session history.
- Live, lazily-expanded filesystem tree including hidden entries and large folders; polls once per second.
- Per-folder session counts including descendants, with hover/click session list, session jump, and right-click new/delete session.
- Folder context actions: new session (exact folder `cwd`), new child folder, delete empty folder, open in the host file explorer.
- Direct session creation at a nested folder uses an internal exact-cwd DSH workspace registration hidden from the project list, so the built-in conversation view opens a usable input.
- Confirmed permanent deletion of idle sessions (running sessions refused), with in-memory tombstone until Host restart.
- Offline regression tests covering filesystem boundaries, folder operations, hidden workspace state, session summaries, deletion guards, and route registration.

### Install

- GitHub: `github:the1here2me/dsh-plugins#path:/plugins/dsh-workspace-tree`
