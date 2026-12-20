# SkyElements refactor tracker

**Status** — Public layout and image checks passed on a Surface Laptop 4. The only remaining checklist step is a visual check on a physical phone or tablet. Signed-in browser tests used a disposable local account with simulated services. Hosted authentication, data services and hardware printing remain unverified.

## Results

| Measure | Before | After |
| --- | ---: | ---: |
| Project files (after count includes tracker) | 282 | 265 |
| TypeScript and TSX modules | 221 | 201 |
| Direct dependencies removed / added | — | 10 / 1 |
| Directories retired | — | 9 |
| ESLint errors | 62 | 0 |
| ESLint warnings | 38 | 0 |

Counts include untracked source files and exclude ignored files. The current import trace reached all 201 TypeScript modules. It started from the route and configuration entry points and followed relative paths, aliases, type imports and literal dynamic imports. The two local CSS imports were checked separately. All 19 public filenames occur in source or README. All 29 migrations remain intact.

Reduce the number of places a developer needs to look for one feature. Remove confirmed dead code, consolidate duplicate behavior, and preserve existing URLs, stored data, permissions and user workflows. Track each batch here through verification and rollback.

## Baseline

At `b099177`, Git tracked 282 files, including 221 TypeScript and TSX files. Counts below are mutually exclusive.

| Area | Files | First review |
| --- | ---: | --- |
| `components/` | 109 | 59 editor files, 3 editor setup files, 35 UI primitives and 12 other components |
| `sales/` | 64 | Compare view-specific logic with existing helpers and services |
| `supabase/migrations/` | 29 | Preserve migration history and ordering |
| `app/` | 28 | Keep routes, layouts, loading states and route-specific clients together |
| `public/` | 19 | Check runtime URLs, downloads and external links |
| `lib/` and `hooks/` | 21 | Check ownership and overlapping exports |
| Repository root | 12 | Review dependencies, configuration and documentation |

Count existing files from `git ls-files --cached --others --exclude-standard` until changes are committed. Exclude local caches, dependencies, environment secrets and editor state from cleanup. A smaller folder tree is useful only when the remaining code is easier to navigate.

## Work queue

Check off each remaining task after recording its verification below.

### 1. Establish a working baseline

- [x] Count tracked files and screen TypeScript imports for removal candidates.
- [x] Record the initial lint, build and type-check results and verify with Node 24 and Bun.
- [x] Trace imports from Next.js routes, layouts, loading and error states, `proxy.ts` and configuration. Resolve `@/*`, relative paths, re-exports, dynamic imports and side effects. Check CSS and generated references separately.

### 2. Remove confirmed unused code

The import trace confirmed that the following modules were outside the active graph. Their unused dependencies were removed with them.

| Candidate | Review scope | Decision |
| --- | --- | --- |
| `hooks/useTheme.ts` | Settings imports the hook from `components/theme-provider.tsx`. Look for callers relying on the wrapper's `mounted` or `isDarkMode` values. | Removed |
| `components/explore-apps-button.tsx` | Search for `ExploreAppsButton` and verify navigation to Apps on desktop and mobile. | Removed |
| `components/ui/button-group.tsx` and `field.tsx` | Check exported component names and generated UI usage. The button styles also reference the group slot. | Removed |
| `components/editor/plugins/toolbar/` | Trace each plugin from the editor setup and floating controls. Keep any shared helpers used by active plugins. | Removed |
| `components/editor/plugins/code-action-menu-plugin.tsx` and `components/editor/transformers/markdown-table-transformer.ts` | Inspect plugin registration, Markdown conversion and saved-note handling. | Removed |

- [x] Resolve the first three rows separately from the editor review.
- [x] Validate the editor candidates against existing notes and new content. Recheck transitive dependencies after each removal.
- [x] Remove only verified files. Git drops directories when their last tracked file is removed.

### 3. Consolidate the editor

- [x] Move `editor.tsx`, `nodes.ts` and `plugins.tsx` from `components/blocks/editor-00/` directly into `components/editor/`. This retires two nested directories. Keep the existing `nodes/` and `plugins/` subdirectories for individual implementations.
- [x] Update both imports in `app/notes/note-client.tsx`, check internal imports and run `git grep -n 'blocks/editor-00' -- app components lib hooks sales`. Expect no matches.
- [x] Verify editor theme CSS, plugin registration and serialized node names. Keep the registry configuration in `components.json` consistent with future editor updates.

### 4. Feature verification

| Batch | Verification and remaining checks |
| --- | --- |
| [x] Shell and auth | Verified the catalog and nested Sales header with a signed-in fixture. Checked theme reloads, modal focus and signed-out redirects on the production build. A real sign-in callback and sign-out still need a disposable account. |
| [x] Settings and profile | Verified the 80-character name limit in the form and action with local fixtures. Preserved the 1,000-character form and 4,000-character action limits for custom instructions pending a product decision. |
| [x] Skye and Notes | Edge verified note persistence, pinning and deletion, attachment upload and recovery from an unsupported file, and scrolling after send and reopen with a disposable local account. |
| [x] Sales | Local production UI checks covered creating and editing a sale, chart refresh, filters, formulas, board, timeline, map actions and virtual PDF printing. Earlier checks covered both calendars, all three table pickers and dashboard export. |
| [x] Other routes on desktop | Checked public navigation, media kit, Sodium copy, responsive layouts and image sizing. Verified the public pages in native Edge on a Surface Laptop 4. |
| [ ] Other routes on mobile hardware | On a phone or tablet, check public navigation and card layouts, Branding previews and Sodium screenshots in portrait and landscape. |
| [x] Shared code | ESLint with zero warnings allowed, TypeScript and regression tests pass. |

### 5. Finish cleanup

- [x] Check public files against JSX, CSS, metadata, README, constructed URLs and externally shared links. Retain assets with uncertain consumers, including the media kit.
- [x] Review dependencies after source cleanup. Check build plugins, peer dependencies, CSS imports and lazy loading before pruning. Update `package.json` and `bun.lock` together.
- [x] Verify a clean install with `bun install --frozen-lockfile`, rerun all checks and update README with the final folder map and development commands.
- [x] Record final file counts, directories retired, duplicates merged, retained exceptions and outstanding risks.

## Verification and rollback

Run from the repository root before changes and after each batch.

```powershell
bun run test
bun run lint
bunx tsc --noEmit
bun run build
git diff --check
git status --short
```

The Bun suite in `lib/regression.test.mjs` covers shared ordering, Pacific day boundaries, filter URLs, calendar dates, profit calculations, profile metadata, route matching, picker placement and PDF output. Run `bun run start` after a successful build. Use disposable test data for the affected checks in each batch and cover all rows before closing the refactor.

| Area | Expected result |
| --- | --- |
| Shell and auth | Signed-out access, sign-in callback, protected routes, sign-out, profile edits and theme changes work across reloads. |
| Notes | Open an existing note, create another, add links, images, code and tables, then reload. Content and formatting survive. Pin and delete the test note. |
| Skye | Send a message with an attachment, reopen the chat and check error handling. |
| Sales | Create and edit a test sale. Filters, formulas and totals agree across relevant views. Check table, chart, map, kanban, timeline and invoice PDF output. |
| Public routes | Follow navigation links on mobile and desktop. Confirm branding downloads, images and copy buttons work. |

Review tracked changes and new files together. After committing a batch, use `git revert <commit>` to reverse it if needed, then rerun the failing check. Keep unrelated changes intact. Any required database change gets a new migration and its own recovery plan.

## Change log

| Batch | Outcome | Verification |
| --- | --- | --- |
| Baseline | Node 26 workspace install | TypeScript passed. Lint reported 62 errors and 38 warnings. Tailwind failed to resolve `tw-animate-css` during build. |
| Dead code | Removed 16 editor modules and four unused UI or hook modules. Moved editor setup and modal into `components/editor/` and browser utilities into its `utils/` folder. | No stale imports. Production compilation covers the active plugin registry. |
| Notes and Skye | One sidebar and pinned-item sorter, fewer unused Notes props and event listeners, shared AI model and quota declarations in `lib/ai/models.ts`. | Checked sort order, input immutability, model IDs and effort fallback. Signed-in interaction tests remain open. |
| Sales | Consolidated date navigation and table popover positioning, dismissal and resize handling. Moved drag auto-scroll into Sales. Updated PDF callback handling and chart loading state. | Checked month selection at year boundaries and leap-day generation. Verify picker placement, invoice printing and chart refresh in browser. |
| Dependencies | Removed seven standalone Radix declarations, Lodash, its types and direct html2canvas. Use the existing Radix package and declare KaTeX directly for its CSS. | Updated `bun.lock`. Clean frozen install and Node 24 production build passed with placeholder Supabase settings. |
| Assets and data | Retained all assets, database history, route files and Supabase client boundaries. | Filename search and signed-out route checks. |
| Navigation and profile | The Apps grid and header use `components/mini-apps.tsx`. One layout selects the active route. Settings and its server action share the name limit. | Kept existing app names, paths and profile authorization. |
| Initial workspace checks | Node 24.24.0, Bun 1.4.5. Rebuilt the generated Turbopack cache after the dependency refresh. | TypeScript, production build and whitespace checks passed. ESLint still reports 30 errors and 29 warnings, down from 62 and 38. |
| Signed-out smoke test | Requested `/`, `/apps`, `/branding`, `/commands`, `/credits`, `/policies`, `/sodium`, `/sales`, `/notes`, `/skye` and the logo. | All returned HTTP 200. Notes and Skye included login redirect markers. No signed-in data was modified. |

## Follow-up after `7629aa5`

- Notes now uses the active note for its breadcrumb, loads a new draft per note and keeps a failed request from opening a blank editable document. The editor uses one image dialog. Removed the unused invariant and browser-detection files.
- Skye and Notes share one delayed loading bar. Skye ignores obsolete chat requests. AI tools use the SDK types. Settings and Sales use the same Pacific date calculation.
- Sales uses the current route for view selection. Pending searches are canceled when navigation or filter changes supersede them. Mobile taps and drags use the tab as the pointer capture target. Invoice previews reset per document.
- Verification used Node 24.24.0 and Bun 1.4.5. Five automated tests passed with 19 assertions. No lint rules were disabled.
- Temporary headless Edge fixtures verified note title and serialized content saves, Markdown loading, stale chat responses, calendar navigation, picker dismissal, Sales search, tab clicks, dragging and Back navigation. The fixtures used local substitutes for data services.
- Production checks covered 11 signed-out routes in Edge, including login redirects, a media kit link check and the Sodium copy action with a simulated clipboard. Real account writes, AI calls, file uploads and invoice printing remain unverified.

## Editor verification after `88f7913`

- The committed tree lacked the documented Bun suite. Recreated the five shared regression tests and added three in `app/notes/note-content.test.mjs`. All eight passed with 25 assertions.
- Extracted `parseNoteContent` unchanged into `app/notes/note-content.ts`. Local fixtures exercise the Notes parser and Lexical registry with saved images, code highlighting, tables, columns and YouTube embeds. Markdown headings, links and bold text survive serialization. Empty and plain-text notes are covered too.
- Compared the moved node and plugin registries, custom nodes, theme files and `components.json` with `b099177`. They are unchanged. Confirmed the production CSS contains `.EditorTheme__code` and no source imports use the old setup path.
- Node 24.24.0 passed ESLint with zero warnings allowed, TypeScript and the Turbopack production build with placeholder Supabase settings. The import trace reached all 200 TypeScript modules.
- Live verification still needs a disposable account with existing notes and a new note edited and reloaded through the UI. No account data was used in these tests.

## Settings verification after `810e8c3`

- Consolidated Settings form initialization and reset logic. Profile validation and metadata conversion now live beside `getUserProfile`. The server action still authenticates before validation and preserves unrelated metadata.
- Headless Edge at 390 and 1,280 pixels verified initial dialog focus, an 81-character insertion capped at 80, saving the name and the 1,000-character instruction field. The real action ran against an in-memory Supabase substitute. It rejected 81-character names and 4,001-character instructions without writing. Live account persistence remains unverified.
- Bun 1.4.5 passed 10 tests with 30 assertions, including trimmed boundary values and custom avatar removal. Node 26.15.1 passed ESLint with zero warnings allowed, TypeScript and the production build.

## Shell, sidebars and Sales after `810e8c3`

- The shell owns route visibility. The grid and switcher share catalog entries, with the current app identified for assistive technology. The login dialog uses Radix for focus containment, scrolling and dismissal.
- Notes and Skye share immutable pin updates. Confirmation names the selected item. Notes keeps its replacement selection after a deletion and reorder. Skye checks the current chat when a delayed deletion completes.
- Both Sales calendars use the same month controls, weekday headings and input formatting. ISO dates can be pasted without rearranging the digits. Recognized invalid dates no longer roll forward through native parsing. All three table pickers share placement styles, scroll within the available height and respond to outside pointer presses.
- Sales redirects preserve repeated filters. Dashboard export loads the PDF libraries on demand, uses the filtered rows and includes payment methods and custom dates. The header shows up to two lines of filters with an ellipsis for longer lists.
- Temporary Edge fixtures at 1,280 × 850 and 390 × 360 used local data and simulated authentication. They checked the Apps grid and nested Sales switcher, both sidebar menus, pinning, unpinning, canceling and confirming deletion, and changing chats before deletion finished. Picker checks covered year boundaries, pasted leap day, panel bounds, inside and outside presses and Escape. A sample dashboard report contained three pages and four chart images at each size.
- The Bun suite checks custom profit and loss totals across filtered rows, monthly chart data and an in-memory PDF. These checks do not exercise a physical printer or external data services.
- Production Edge checks confirmed dark and light themes on reload, focus moving into the login dialog, Shift+Tab staying inside, Escape returning focus to Sign in and outside dismissal on mobile. A signed-out Sales chart request preserved both store filters and a search containing a plus sign and ampersand. The Sales root and invalid views retained filters when redirecting to the table. The callback without a code returned HTTP 307.
- Node 26.15.1 and Bun 1.4.5 passed 16 tests with 73 assertions, ESLint with zero warnings allowed, TypeScript, the production build and whitespace checks.

## Local verification against the original checklist

The production build ran in headless Edge with disposable data. A temporary local fixture handled authentication, database requests, storage, AI responses and map tiles. No hosted account, real AI quota or external records were used.

### Editor removals and Notes

The import trace at `b099177` found 16 unreachable editor modules and four unused UI or hook modules. Removing each of the 16 editor modules in turn from the dependency graph left the reachable set unchanged. The two helpers moved into `utils/` were still used at that point. Their callers were updated in `88f7913` when those helpers were removed. The current trace reached 201 of 201 modules with no unresolved local TypeScript imports. No further deletions were needed.

Edge opened an existing Markdown note with a heading, bold text and a link. In a new note, the editor created an automatic link, an image, highlighted code and a two-by-two table. All survived reload, including a subsequent cell edit. Pinning and deleting the new note left the original accessible. The Bun tests also reopened serialized blocks.

### Skye

The browser uploaded a text file into temporary storage. Its bytes matched the original, and the attachment and messages reappeared after reopening the chat. With two long responses, the most recent prompt appeared at the same vertical position after send and reopen. The unsupported-file error could be dismissed.

### Sales

All five views and dashboard export use the same filtered rows. Table, board and timeline share sorting. The map reuses normalized coordinates for pins and bounds. Edge verified an order edit that changed displayed profit from RM 85 to RM 105, both board cards, a dated timeline entry, a sale popup, fitting pins, fullscreen and coordinate search.

The checks exposed two problems. A pasted coordinate pair could match a postcode, and the table could show RM 95 while the chart showed RM 105. Coordinates now take precedence over postcode suggestions. The shared rows apply the saved formula while preserving the database-generated profit as input. The table and chart agreed at RM 95 after saving and reloading, and RM 25 with a store filter. Saving the formula issued one settings update and no sale updates.

The invoice viewer rendered both pages of a local PDF. Edge printed a copy of the prepared frame with its images embedded to a two-page PDF. The frame was removed afterward. Separate checks covered single images and broken, empty and blocked inputs. Physical printing and hosted service behavior were outside this local run.

Bun passed 19 tests with 90 assertions. ESLint with zero warnings allowed, TypeScript, the production build and whitespace checks passed.

## Public routes after `b8c9b57`

- [x] Consolidated four Branding icon cards. Fixed the wordmark stretching at a 320-pixel viewport. It now scales proportionally to 192 pixels there and retains its 209-pixel width on larger screens.
- [x] Consolidated five Sodium example cards and calculated their display dimensions from the PNG sizes at the existing 45% scale.
- [x] Removed the two-line limit from the clone command. Display and copy use the same string. Repeated clicks restart the confirmation timer.

Headless Edge checked the production pages at 320, 375, 640, 768 and 1,280 pixels. All 17 images decoded, retained their proportions and fit their cards. Neither page overflowed horizontally. The media kit returned 24,385 bytes. A simulated clipboard received the visible command and the confirmation reset after repeated clicks.

All 19 Bun tests passed with 90 assertions. ESLint with zero warnings allowed, TypeScript, the production build and whitespace checks passed.

## Surface Laptop 4 verification

Reviewed dark-mode screenshots from the production build in native Edge at 175% display scaling. The home page, Branding, Commands, Credits, Policies and Sodium fit both the maximized 1,419 × 819 viewport and a resized 493 × 790 window. Visible images decoded and retained their proportions. No page overflowed horizontally. Signed-out access to `/apps` returned to the home page as expected.

Both black monochrome icons were hard to see on the dark Branding cards. Added white backings in dark mode and verified the previews at both widths. The downloadable assets are unchanged. All 19 tests, lint, TypeScript, production build and whitespace checks passed. No physical mobile device was available.
