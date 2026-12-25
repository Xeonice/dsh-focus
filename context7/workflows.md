# Kijun {version} workflow recipes for agents

Use the local version of @douglas-agent/kijun for implementation. The public docs cover shared behavior. Product-specific permissions, private rules and real transactions belong in the host application.

## Select the frame and content independently

For an application root use one AppShell. In the collapsed navigation a project without an icon uses its initial. Give projects with the same initial distinct icons. Supply navigation and the actual project, workspace, environment and capabilities. Passing account creates AccountMenu. In a collapsed desktop shell the first header action is expand. In an expanded shell the collapse action sits beside the wordmark. Both buttons are 32px with a 12px inset. Keep a single 32px avatar at the end of the header. The menu contains the name, role and available actions. Enter opens it and Escape restores focus.

Use a short, recognizable environment label such as PROD or STAGING. At 320 and 390 CSS pixels, check that the last glyph fits inside its own badge when the project selector is present. When an app supports manual themes, a system preference change must leave a user's explicit choice intact.

A queue home places QueuePage directly inside AppShell. Keep the document body margin at zero. The 19px title, search and list have independent layout from the detail scroller. Use scopeKey and value for identity. A new object starts at the top, a refresh of the same object keeps its position and an explicit matching position can target an anchor. Avoid an extra grid or second split. For an embedded queue choose hosted and SplitView. An independent page uses standalone.

In a desktop QueuePage let the detail panel handle vertical scrolling. Check the last log line is actually visible after PageDown or End. Do not add an inner vertical scroller. If supplied, queue.statuses is an array of visible short labels, not selectors.

Pass one filter control to QueuePage to keep it beside the search field. It moves to the next row when less than 110px would be left for typing. Pass several side by side to give them their own row below the field. From 541px to 950px they stay on the search row when they fit. Omit children on a Dropdown used as a filter so its button shows the current choice without opening the menu. A string heading in groups renders as an h2. See kijun-queuepage--filters.

Use a single stable element for the browser ready selector. QueryTable preserves a minimum of 100px for automatic row headers and 80px for other automatic columns. Check short IDs and badges at narrow widths. For horizontally scrollable tables, tab to the last sortable header and verify both the caption text and the sort button’s focus outline are in view once scrolling finishes. Test QueryTable with an actual loading transition. After a keyboard request the sorted header, current page, or retried table should regain focus unless the user moved elsewhere.

Use PageHeader for a regular 23px content title. Choose RecordBrowser for one selected summary, QueryTable for searching, sorting and paging across rows, and EvidenceBlock for redacted logs and diffs. Remote QueryTable receives one page of rows and remote.total. Pass query, page and sort to the service through onChange. Keep authorization and effects in the host.

Assign aria-haspopup="dialog" to dialog launchers. Form and FormPreviewLayout expose submitOpensDialog to mark a confirmation step and support focus restoration after a pointer click in WebKit. See kijun-formpreviewlayout--confirm.

ReviewLayout keeps the picker when a selected item disappears and hides stale evidence, actions and results. Check kijun-reviewlayout--unselected and kijun-reviewlayout--empty. Dropdown includes its displayed default choice in the accessible name and scrolls long menus locally. With a custom trigger include all visible words in the accessible name.

Use DetailLayout for a focused detail with a visible back link, FormPreviewLayout for a form followed by a read-only preview, and ReviewLayout for evidence and decisions including a read-only state. ChangeSummary preserves empty strings, missing values, false and zero separately. AppShellExample and QueryTableExample are patterns. Use flow--app-shell and compose--query-table for those examples. Only kind=react is an import.

```sh
npx --no-install kijun preflight ui --frame app --content queue --json
npx --no-install kijun show kijun-appshell--default --json
npx --no-install kijun show kijun-appshell--expanded --json
npx --no-install kijun show kijun-accountmenu--opened --json
npx --no-install kijun show kijun-querytable--remote --json
```

Register reviewed entries in kijun.json pages with entry, optional root, frame, content, capabilities, config and local route. Content can be queue, records, queryTable, detail, formPreview, review or custom. Inspect each installed release with kijun preflight ui --page home --project --json. Build both targets and run kijun browser --page home --engine all --record. For full queues test two selectable items and long scrollable evidence at 951px and 1024px. Switch from short to long detail without replacing its root. Press Tab immediately and confirm focus reaches the scrolling panel. On Shift+Tab, End and Home, check the entire focused row inside its list, including a partially visible last row. Scope repeated names to their header, panel or dialog. Review measured probes for title, focus, responsive drawer and account. Missing evidence is not a pass. A project without a registry can declare frame and content in its trusted local browser config. Do not write fake region markers or duplicate layout grids.

Flex accepts numeric gap values of 0, 4, 8, 12, 16, 20, 24 and 32. The installed preflight reports unsupported literal gap values against the current API for Flex, Grid, Masonry and Space. Run kijun check and the project type checker after the first edit. A dynamic spread can override a literal, so verify the final rendered value too. The Flex cross axis defaults to center. For a vertical stack, set align to start for a heading with supporting text or stretch for full-width fields. Rows wrap by default. Vertical stacks stay in one column unless wrap is set, so cards keep their natural height.

## Check a project before editing

Use the installed package in the application directory. Review proposed changes before initializing a new project. Do not overwrite an existing Skill or bypass the project’s policy checks.

```sh
npm ls @douglas-agent/kijun --depth=0
npx --no-install kijun skill --dry-run
npx --no-install kijun init src --dry-run
```

## Verify the indexed component release

Ask Context7 for the Kijun release fingerprint in /xeonice/kijun-docs. Compare it with reference/release.md at tag v{version}. The Sync Context7 job verifies this fingerprint after publication. If the indexed version differs from the installed version, use the local CLI and type declarations for the project. Choose the draft example for persistent input and the typed example for one-time confirmation.

```sh
npm ls @douglas-agent/kijun --depth=0
npx --no-install kijun show kijun-dialog--draft --json
```

## Plan visual and interaction checks before coding

Use the installed Kijun UI preflight. Choose standalone for a form or detail, queue for an embedded queue, or shell for the full rail and header layout. The plan lists visual checks, interaction checks, selectors and local Storybook references. It does not execute project code or certify a running page.

```sh
npx --no-install kijun preflight ui --layout queue --json
npx --no-install kijun show design/layout --json
npx --no-install kijun show kijun-queue--keyboard --json
npx --no-install kijun show kijun-drawer--navigation --json
```

## Check design tokens, controls and test declarations before building

Use --project to run the same source checks as kijun check. Use --config to parse the reviewed local configuration without running it. Combining both checks reports source locations and declaration paths. The starter runs npm run preflight before building the app and Storybook.

```sh
npx --no-install kijun preflight ui --layout queue --project --config kijun.browser.mjs --json
npx --no-install kijun check --json
npx --no-install kijun token queue-selected --json
```

Fix unknown or misapplied tokens, fixed typography, spacing, radii, shadows and durations. Use --ah-type-body for body text and --ah-space-12 for spacing. Direct opaque foreground and background tokens can be checked for contrast in both themes. Confirm actual text size, opacity, inherited colors, clipping, target geometry and focus indicators in a browser.

Give icon buttons a label, fields a persistent name and dialogs a title. Include visible button or link text in its accessible name. Keep focusable controls accessible and follow document order. Place adjacent controls side by side. Avoid nested buttons and empty handlers. Connect controlled input updates and overlay dismissal. Name the project's scenarios freely. The page profile has no required business workflows. Product tests retain responsibility for data, permissions, transactions and domain state.

## Check hooks, protect unsaved edits and keep results with their object

Turn on the React rules-of-hooks and exhaustive-deps checks as errors and run them before merging. Use eslint-plugin-react-hooks where ESLint is already set up. Otherwise use oxlint with this .oxlintrc.json, which enables only these two rules. A hook called directly inside a story render function is reported, so move that content into a component with a capitalized name.

```json
{
  "plugins": ["react"],
  "categories": { "correctness": "off" },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/exhaustive-deps": "error"
  }
}
```

```sh
npm install --save-dev --save-exact oxlint@1.99.0
npx --no-install oxlint src
```

When edits are not saved as a draft, ask before following a link, going back, reloading or closing the tab. Offer to keep editing or discard the changes. Use DatePicker and TimePicker with a visible time zone instead of asking for a typed format. Store an operation result by object ID and show it only on that object. Do not carry it over to the next selection. Name the object when the message appears elsewhere.

## Choose dismissal behavior

Set aria-haspopup="dialog" on the opening Button or IconButton. Verify keyboard and pointer entry, focus inside the modal, Escape, backdrop cancellation and focus return. Dialog and Drawer default to cancelling on a backdrop click. Use dismissOnBackdrop={false} to prevent accidental closure while editing. Lock custom footer actions while busy. When a focused control disappears, check that focus returns to the modal title. Keep a valid selection if the user has already moved.

```sh
npx --no-install kijun show kijun-dialog--draft --json
npx --no-install kijun show kijun-dialog--busy --json
npx --no-install kijun show kijun-splitview--read-only --json
```

## Run browser acceptance in the consuming project

When a full page changes, let the host route restore a visible reading target before moving focus. Test after scrolling the previous page at 320px and 390px. Preserve position and focus on same-record refresh. Respect explicit anchors, history and modal focus. In a narrow review card, ChangeSummary adapts to the container and allows keyboard scrolling within the table below 220px.

In Storybook use the typed role query with the accessible name. Do not pass Playwright-only options to storybook/test. Check actual busy state instead of waiting for a disabled control to become enabled. For Storybook play functions use waitFor with assertions on dialog visibility and restored focus. Assert actual visibility of the final log line separately from the presence of its text.

Review the trusted local kijun.browser.mjs before running it as Node code. Use the page profile, a visible ready selector, full project Story IDs and a non-empty play subset. Supply scenarios with a check assertion for each. Use audit while a menu or dialog is open. An optional checkStory callback must assert on each configured story. For queue checks set queue.rows and optionally queue.statuses to test the layout of matching short labels. A label count of zero means none were measured. Explicit app declarations use built-in selectors. For a legacy complete shell use the nine selectors returned by the plan.

Build the app and Storybook, then run the browser test with local synthetic data. Confirm the actual play outcomes and keyboard paths. Review clipping, tab order, focus and text contrast in both themes at desktop and narrow widths. Review incomplete axe findings manually. Keep reports, screenshots and videos local.

A render-loop issue means the page keeps rendering again without any input. The screenshot can look normal while the page keeps the processor busy. A common cause is an effect that updates state and depends on an object, array or function created on every render. Update state in the event handler or derive the value while rendering, and depend on strings or numbers. A loop started by a click can freeze the page, so the report may also show a timeout. A renders.commits value of 0 means React was not observed and is not a pass.

```sh
npx --no-install kijun browser --json
npx --no-install kijun browser --engine all --record --json
```

## Report a gap locally

Generate a report template, fill it with synthetic data and validate the result before sharing it with the maintainer through an approved private channel. Use a new filename. Never post reports to a public repository or send them to a retrieval service.

```sh
npx --no-install kijun feedback kijun-dialog--draft > kijun-report.json
npx --no-install kijun feedback --check kijun-report.json
```
