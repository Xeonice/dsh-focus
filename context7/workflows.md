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

## Report a gap locally

Generate a report template, fill it with synthetic data and validate the result before sharing it with the maintainer through an approved private channel. Use a new filename. Never post reports to a public repository or send them to a retrieval service.

```sh
npx --no-install kijun feedback kijun-dialog--draft > kijun-report.json
npx --no-install kijun feedback --check kijun-report.json
```
