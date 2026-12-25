#!/usr/bin/env python3
"""Reconstruct observed file batches for an unscored, read-only shift-left study."""

import argparse
import difflib
import json
import re
import shutil
import subprocess as sp
import tempfile
from pathlib import Path
from run import HERE, SLOTS, SHA, dump, hashes, plan, load
from evidence import ops, verify


def execute(cmd, work, ok):
    result = sp.run(cmd, cwd=work, text=True, stdout=sp.PIPE, stderr=sp.STDOUT, timeout=120)
    if result.returncode not in ok:
        raise RuntimeError(result.stdout[:200])
    return result.stdout


def observed_prefix(before, after, expected):
    """Handle older observers that hashed a file then copied a later edit.

    Accept a prefix of complete line edits only when the original *full* file
    digest matches. This is for the unscored replay. Never repair sealed data.
    """
    a, b = before.splitlines(True), after.splitlines(True)
    if len(a) <= 5000 and len(b) <= 5000:
        for tag, _, end, _, stop in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if tag != "equal":
                candidate = b"".join(b[:stop] + a[end:])
                if SHA(candidate) == expected:
                    return candidate
    raise ValueError("No exact match for observed file digest")


def apply_event(root, draft, event, following=None):
    recovered = []
    for name, sha in event.get("changed", {}).items():
        path = root / name
        assert path.resolve().is_relative_to(root) and not path.is_symlink()
        if not sha:
            path.unlink(missing_ok=True)
        else:
            f = draft / "edits" / str(event["step"]) / name
            path.parent.mkdir(parents=True, exist_ok=True)
            value = f.read_bytes()
            if SHA(value) != sha:
                if not path.is_file() or SHA(value) != (following or {}).get("changed", {}).get(name):
                    raise ValueError(f"Unverified intermediate observation at {f}")
                value = observed_prefix(path.read_bytes(), value, sha)
                recovered.append(dict(file=name, step=event["step"], sha256=sha, next=following["step"]))
            path.write_bytes(value)
    return recovered


def type_errors(output):
    return [s for s in output.splitlines() if re.search(r"error TS\d+", s)]


def replay(lab):
    seals = verify(lab)
    result = {}
    p = plan(lab / "plan")
    for k in SLOTS:
        with tempfile.TemporaryDirectory(prefix="kj-batches.", dir="/private/tmp") as t:
            work = Path(t).resolve() / "consumer"
            shutil.copytree(lab / "seed", work)
            execute(["npm", "ci", "--offline", "--ignore-scripts", "--no-audit", "--no-fund"], work, [0])
            for n in range(1, p["rounds"] + 1):
                d = lab / k / f"R{n}"
                observed = []
                missed = []
                events = list(ops(d))
                recovered = []
                for i, e in enumerate(events):
                    following = events[i + 1] if i + 1 < len(events) else None
                    recovered.extend(apply_event(work, d, e, following))
                    changed = [
                        name
                        for name in e.get("changed", {})
                        if name.startswith("src/") or name == "kijun.browser.mjs"
                    ]
                    if not changed:
                        continue
                    # Trusted tools only. Neither start the app nor load kijun.browser.mjs.
                    s = json.loads(
                        execute(["node_modules/.bin/kijun", "check", "src", "--json"], work, [0, 1])
                    )
                    extra = json.loads(execute(["node", HERE / "diagnostics.mjs", work], work, [0]))
                    types = type_errors(execute(["node_modules/.bin/tsc", "--noEmit"], work, [0, 1, 2]))
                    observed.append(
                        dict(
                            step=e["step"],
                            at=e["at"],
                            changed=changed,
                            standard=s["issues"],
                            additional=extra,
                            types=types,
                        )
                    )
                actual = hashes(work, work=True)
                files = load(d / "files.json")
                for name in set(actual) | set(files):
                    if actual.get(name) != files.get(name):
                        missed.append(name)
                if missed:
                    # A background change was not attributed to a step. Do not infer its first appearance.
                    raise ValueError(f"Cannot verify incremental replay {k} {n}: {missed}")
                result[f"{k}R{n}"] = dict(
                    seal=seals[f"{k}R{n}"],
                    recovered=recovered,
                    observed=observed,
                    commands=[
                        (e["step"], e["at"], e["args"]["CommandLine"])
                        for e in ops(d)
                        if "CommandLine" in e["args"]
                        and re.match(
                            r"npm run (check:focus|preflight|typecheck|test:browser)",
                            e["args"]["CommandLine"],
                        )
                    ],
                )
    dump(lab / "checkpoints.json", result)
    print(len(result), "drafts reproduced from tool observations")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("lab", type=Path)
    replay(cli.parse_args().lab.resolve())
