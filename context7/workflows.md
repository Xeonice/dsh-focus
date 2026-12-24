# Kijun {version} workflow recipes for agents

Use the local version of @douglas-agent/kijun for implementation. The public docs cover shared behavior. Product-specific permissions, private rules and real transactions belong in the host application.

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

## Review an approval in a workspace

Combine Queue with SplitView. Changing the selected item updates the detail panel without submitting anything. Show the target, environment, scope and evidence before presenting a decision. Use CodeDiff for changes, Dialog for a decision and Notice for its outcome. Recheck identity, permission and revision before a write. Acknowledging approval must not imply execution.

```sh
npx --no-install kijun show kijun-queue--keyboard --json
npx --no-install kijun show flow--approval-review --json
npx --no-install kijun show kijun--approvals --json
```

## Choose dismissal behavior

Declare aria-haspopup="dialog" on Button or IconButton when opening a dialog. Verify pointer and keyboard cancellation, including WebKit. When success removes the opener, move focus to the visible detail or queue after rendering. Check again after the transient message disappears and after the user moves focus.

Dialog and Drawer default to cancelling on a backdrop click. Disable backdrop dismissal when accidental closure would be costly. Retain the editable reason in parent state, scoped by actor, project, environment, request and revision. Clear one-time confirmation text on every close. Lock custom actions while busy, preserve drafts on failure and check uncertain outcomes before retrying.

```sh
npx --no-install kijun show kijun-dialog--draft --json
npx --no-install kijun show kijun-dialog--typed --json
npx --no-install kijun show kijun-dialog--busy --json
```

## Review a change in an admin console

Use the same semantic tokens and interaction states as the workspace. Distinguish a request from an applied change. Protect unsaved fields, preview the scope, show an audit record and provide recovery from stale data, partial failure or loss of permission.

```sh
npx --no-install kijun show admin--changes --json
npx --no-install kijun show admin--audit --json
npx --no-install kijun check --json
```

## Verify an approval deadline and access scope

Authorize approvals and rejections separately. Test read-only roles, self requests, double submission, failure, retry and expiry. Recheck actor, project, environment, request ID, revision and pending state on confirmation, retry and authoritative commit. Block new decisions at or after the deadline. A receipt may arrive after a valid commit. Reconcile uncertain writes before retrying. Clear selection, search, filters, drafts and stale responses when scope changes, including when returning to the previous identity.

## Pin the original request when the pending list changes

Create two same-name pending requests with different IDs, tickets, targets and deadlines. Use a short resource alias in the queue, the applicant and ticket below it and a single time in meta. Show the complete target and revision in details and in the dialog. Distinguish the decision deadline from a grant's duration after activation.

Capture the actor, project, environment, request ID, revision, action, target and evidence on open. The browsing selection may fall back to another row. Neither the dialog nor its submission may use that fallback. When the original request expires, keep the original identity visible and disable both decisions. After dismissal, focus a valid heading or queue instead of a different record's action. Verify no write and no draft transfer.

Keep unresolved attempts outside the dialog. Bind the attempt identifier to the exact scope, decision and payload. Reopening must query the original attempt before any retry or opposite decision. Recover a committed result once. Confirm a non-commit, revalidate authority and time, and require fresh confirmation before retrying. A rejection must appear with its reason in the correct detail and history without creating a grant.

Test with an existing rejection draft on the next item. It must never enable a decision in the expired dialog. Reconcile across a deadline and a filter change. The original history must update exactly once and the adjacent record must remain unchanged. A failed lookup cannot prove a non-commit. Clear one-time input before a permitted retry.

```sh
npx --no-install kijun show kijun-splitview--filtered-approval --json
npx --no-install kijun show kijun-dialog--receipt-recovery --json
npx --no-install kijun show kijun-drawer--navigation --json
```

## Preflight approval checks before coding and building

Use Kijun 3.2 or later. For a decision screen select standalone, queue or shell to match its layout. Before writing UI, generate a plan with the same required scenarios as browser acceptance. Start with failing tests for filtered expiry and retryConfirmation in the original open dialog. Track request, decision and grant counts separately.

```sh
npx --no-install kijun preflight approval --layout shell --json
npx --no-install kijun preflight approval --layout shell --config kijun.browser.mjs --json
```

Use the second command before building. It parses local declarations without running project code. Missing callbacks, empty bodies and missing destructured check or audit parameters produce issues. Factories and imported functions may require explicit local declarations. Both modes return executed false. Run kijun check and inspect dialog-selection-fallback locations for an unsafe first-row fallback. Always run actual browser checks after building.

## Run browser acceptance in the consuming project

Use the local Kijun CLI. The static check lists browserReview targets but does not run a browser. Review the trusted local configuration file kijun.browser.mjs before executing it. Run browser --init only when creating an example. Adapt selectors, scenario assertions and Story IDs to the application. Install Playwright and axe-core in the project and build the app and Storybook first.

```sh
npx --no-install kijun browser --help
npx --no-install kijun check --json
npx --no-install kijun browser --engine all --record --json
```

For decision writes use profile approval with checkStory and scenarios keyboard, scope, readOnly, selfApproval, draft, retry, expiryOpen, expiryRetry, expiryPending, rejectExpiry, receiptReopen, retryConfirmation, rejectReceipt and focus. For queue or shell add expiryFilteredApprove and expiryFilteredReject. For a full shell also add darkDrawerAndMenu. Run browser --help --json for the installed contract. Capture intermediate states using audit while the expired dialog is still open, on reopening before reconciliation, after confirming a non-commit within the still-open dialog, and in narrow dark navigation. Verify that the original confirmation cannot authorize a new attempt even if the dialog was never closed.

Assert the original request ID, revision and actual outcome within the selected detail or dialog in both Storybook play and checkStory. Never pick the first global text match to bypass duplicate content. Reject thrown exceptions even after a success event. Check both themes with Drawer variant="navigation", a 236px opaque panel at 390px, visible label and count in the expanded navigation name, and long details scrolling inside the panel at 951 and 1024px. Read the installed Skill references for implementation and browser review.

Full home layouts use viewport width for the queue. Embedded SplitView uses container width. Check 950 and 951 pixels, 800 and 801 pixels, and narrow widths down to 320. Inspect both themes, actual selected text inside nested layouts, accessible names, short status words and focus. Review incomplete axe findings manually. Keep report.html, report.json, screenshots and videos local. Never send them to Context7.

## Report a gap locally

Generate a report template, fill it with synthetic data and validate the result before sharing it with the maintainer through an approved private channel. Use a new filename. Never post reports to a public repository or send them to a retrieval service.

```sh
npx --no-install kijun feedback kijun-dialog--draft > kijun-report.json
npx --no-install kijun feedback --check kijun-report.json
```
