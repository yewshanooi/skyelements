# SkyElements refactor tracker

**Status** — The initial cleanup and follow-up are committed at `7629aa5` and `88f7913`. The current batch restores missing regression tests and verifies editor compatibility. Live signed-in workflows still need verification.

## Results

| Measure | Before | After |
| --- | ---: | ---: |
| Project files (after count includes tracker) | 282 | 264 |
| TypeScript and TSX modules | 221 | 200 |
| Direct dependencies removed / added | — | 10 / 1 |
| Directories retired | — | 9 |
| ESLint errors | 62 | 0 |
| ESLint warnings | 38 | 0 |

Counts include untracked source files and exclude ignored files. The import trace reached all 200 TypeScript modules. It started from the route and configuration entry points and followed relative paths, aliases, type imports and literal dynamic imports. The two local CSS imports were checked separately. All 19 public filenames occur in source or README. All 29 migrations remain intact.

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
- [ ] Validate the editor candidates against existing notes and new content. Recheck transitive dependencies after each removal.
- [ ] Remove only verified files. Git drops directories when their last tracked file is removed.

### 3. Consolidate the editor

- [x] Move `editor.tsx`, `nodes.ts` and `plugins.tsx` from `components/blocks/editor-00/` directly into `components/editor/`. This retires two nested directories. Keep the existing `nodes/` and `plugins/` subdirectories for individual implementations.
- [x] Update both imports in `app/notes/note-client.tsx`, check internal imports and run `git grep -n 'blocks/editor-00' -- app components lib hooks sales`. Expect no matches.
- [x] Verify editor theme CSS, plugin registration and serialized node names. Keep the registry configuration in `components.json` consistent with future editor updates.

### 4. Feature verification

| Batch | Remaining checks |
| --- | --- |
| [ ] Shell and auth | Check the shared Apps catalog in the signed-in grid and header, nested Sales routes, theme hydration, modal focus and auth redirects. |
| [ ] Settings and profile | Check the shared 80-character name limit in the form and server action. The existing custom instruction limits differ between the form (1,000) and action (4,000). Preserve those until product behavior is decided. |
| [ ] Skye and Notes | Verify both sidebar variants, pin order, deletion confirmation, message scrolling, attachment uploads and saved editor content. |
| [ ] Sales | Exercise the two calendars and all three table pickers. Check outside clicks, Escape, narrow viewports, chart refresh, map actions, formulas and PDF output. |
| [ ] Other routes | The public routes, media kit link and Sodium copy action passed in Edge. Check visual layout and image sizing on physical devices. |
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

The Bun suite in `lib/regression.test.mjs` covers shared ordering, Pacific day boundaries, filter URLs, calendar dates and profit calculations. Run `bun run start` after a successful build. Use disposable test data for the affected checks in each batch and cover all rows before closing the refactor.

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
