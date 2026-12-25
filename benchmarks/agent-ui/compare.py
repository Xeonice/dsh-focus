#!/usr/bin/env python3
"""Compare two sealed trials only when the task, environment and scoring match."""

import argparse
from pathlib import Path
from run import PLAN, SLOTS, dump, fingerprint, hashes, load
from evidence import verify


def controls(lab, suite):
    fixed = load(lab / "freeze.json")
    ids = verify(lab)
    result = lab / "evaluations" / suite
    h = hashes(result)
    del h["summary.json"]
    summary = load(result / "summary.json")
    if fingerprint(h) != summary["hash"]:
        raise ValueError("Evaluation files changed")
    if load(result / "evaluator.json")["plan"] != fixed["plan"]:
        raise ValueError("Evaluation belongs to another plan")
    seed = load(lab / "seed/package-lock.json")
    deps = {
        name: v
        for name, v in seed["packages"].items()
        if name not in ["", "node_modules/@douglas-agent/kijun"]
    }
    scaffold = hashes(lab / "seed")
    for path in list(scaffold):
        if path.startswith((".agents/", "vendor/", "public/")) or path in [
            "AGENTS.md",
            "kijun.json",
            "package.json",
            "package-lock.json",
        ]:
            del scaffold[path]
    drafts = {label: load(result / label[:1] / label[1:] / "grade.json") for label in ids}
    if not all(drafts[k]["seal"] == seal for k, seal in ids.items()):
        raise ValueError("Draft and measured source differ")
    engines = {load(f)["version"] for f in result.glob("*/R*/measured.json")}
    if len(engines) != 1:
        raise ValueError("A single scoring browser build is required")
    plan_hashes = hashes(lab / "plan")
    setup = {key: fixed[key] for key in ("cli", "binary", "node", "npm", "os")}
    setup.update(
        controls=fingerprint({key: plan_hashes[key] for key in PLAN}),
        scoring=load(result / "evaluator.json")["inputs"],
        chrome=next(iter(engines)),
        scripts=load(lab / "seed/package.json")["scripts"],
        skeleton=fingerprint(scaffold),
        deps=fingerprint(deps),
    )
    treatment = {key: fixed[key] for key in ("version", "package", "skill", "starter")}
    return dict(setup=setup, treatment=treatment, result=summary["replicas"], drafts=drafts)


def delta(left, right):
    changed = sorted(
        k
        for k in set(left["setup"]) | set(right["setup"])
        if left["setup"].get(k) != right["setup"].get(k)
    )
    if changed:
        raise ValueError("Not comparable: " + ", ".join(changed))
    diff = {}
    for k in SLOTS:
        a, b = left["result"][k], right["result"][k]
        diff[k] = dict(
            first=b["first"] - a["first"],
            last=b["last"] - a["last"],
            weighted=round(b["weighted"] - a["weighted"], 2),
            drafts=[y - x for x, y in zip(a["scores"], b["scores"])],
        )

    def missed(d):
        return {k for k, v in d["items"].items() if v["earned"] < v["max"]}

    items = {}
    for k, d in left["drafts"].items():
        prev, cur = missed(d), missed(right["drafts"][k])
        items[k] = dict(
            recovered=sorted(prev - cur), regressed=sorted(cur - prev), remaining=sorted(prev & cur)
        )
    return dict(before=left["treatment"], after=right["treatment"], replicas=diff, criteria=items)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("before", type=Path)
    cli.add_argument("after", type=Path)
    cli.add_argument("--suite", default="final")
    args = cli.parse_args()
    if not args.suite.isidentifier():
        raise SystemExit("Invalid evaluation label")
    result = delta(controls(args.before, args.suite), controls(args.after, args.suite))
    dest = args.after / "comparison.json"
    if dest.exists():
        raise SystemExit("Already compared; choose a fresh after directory")
    dump(dest, result)
    print(result["replicas"])
