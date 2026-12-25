#!/usr/bin/env python3
"""Verify all trial boundaries and preserve provider-visible operations without opening a session."""

import argparse
from pathlib import Path
import json
import re
from run import SLOTS, SHA, digest, dump, fingerprint, hashes, load, plan, prompt, redacted

DONE = ("DONE", "ERROR", "CANCELLED")
TESTS = ("check:focus", "preflight", "typecheck", "build", "build:storybook", "test:browser")


def events(directory):
    return [json.loads(s) for s in (directory / "events.ndjson").read_text().splitlines() if s.strip()]


def ops(directory):
    return [r for r in events(directory) if r.get("tool") and r["state"] in DONE]


def verify(lab):
    frozen = lab / "plan"
    p = plan(frozen)
    lock = load(lab / "freeze.json")
    assert lock["plan"] == fingerprint(hashes(frozen)), "Plan hash mismatch"
    seed = hashes(lab / "seed")
    assert lock["seed"] == fingerprint(seed)
    ids = set()
    checks = {}
    for k in SLOTS:
        isolation = load(lab / "isolation.json")[k]
        assert isolation["initial"] == lock["seed"]
        assert isolation["readable"] == dict(self=True, peer=False, repo=False, rubric=False)
        parent = cid = None
        prev = -1
        expected = [f"R{n}" for n in range(1, p["rounds"] + 1)]
        assert sorted(x.name for x in (lab / k).glob("R*")) == expected, "Incomplete or extra rounds"
        for label in expected:
            n = int(label[1:])
            d = lab / k / label
            item = load(d / "seal.json")
            index = hashes(d)
            parent_digest = index.pop("seal.json")
            assert item["evidence"] == fingerprint(index), (k, label, "altered evidence")
            assert item["parent"] == parent and item["valid"] and item["round"] == n
            assert item["plan"] == lock["plan"]
            assert item["prompt"] == index["prompt.txt"] == SHA(prompt(frozen, n).encode())
            assert item["session"]["model"] == p["model"] and item["session"]["effortFlag"] == p["effort"]
            assert item["session"]["effortReturned"] in (None, p["effort"])
            assert item["provider"]["status"] == "SUCCESS" and item["exit"] == 0
            current = hashes(d / "project")
            assert current == load(d / "files.json") and fingerprint(current) == item["files"]
            assert all(current.get(name) == value for name, value in seed.items())
            if n == 1:
                cid = item["session"]["id"]
                assert cid and cid not in ids
                ids.add(cid)
            assert item["session"]["id"] == cid
            lines = events(d)
            assert len([e for e in lines if e["event"] == "init"]) == 1
            assert lines[0]["id"] == cid and lines[-1]["event"] == "result"
            assert len(item["inputs"]) == 1 and item["inputs"][0] > prev
            if n == 1:
                assert item["inputs"] == [0]
            assert [
                event["step"]
                for event in lines
                if event.get("type") == "user_input" and event["state"] == "DONE"
            ] == item["inputs"]
            prev = max(event["step"] for event in lines if "step" in event)
            assert len(ops(d)) == item["tools"]
            for event in ops(d):
                if event.get("output"):
                    assert index[event["output"]] == event["hash"]
            checks[k + label] = parent_digest
            parent = parent_digest
    return checks


def expand(lab, k, n, d):
    """Only explicit command-output links, for a verified fresh CID and exact step. No session store scan."""
    seal = load(d / "seal.json")
    cid = seal["session"]["id"]
    root = Path(load(lab / "runtime.json")["roots"][k])
    assert re.fullmatch(r"[a-f0-9-]{36}", cid)
    supplements = {}
    for e in ops(d):
        if "output" not in e:
            continue
        text = (d / e["output"]).read_text()
        if "output was truncated" not in text[:160]:
            continue
        i = e["step"]
        rel = f".gemini/antigravity-cli/brain/{cid}/.system_generated/steps/{i}/output.txt"
        location = Path.home() / rel
        target = lab / "expanded" / k / f"R{n}" / f"{i}.txt"
        supplements[i] = dict(status="truncated")
        if (
            f"file://$HOME/{rel}." in text[:400]
            and e["tool"] == "run_command"
            and location.resolve() == location
            and location.is_file()
        ):
            if not target.exists():
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(redacted(location.read_text(errors="replace"), root))
        if target.is_file():
            supplements[i] = dict(
                status="supplement", path=str(target.relative_to(lab)), hash=digest(target)
            )
    return supplements


def command_result(body):
    m = re.search(r"(?:exited with code|exit code:?)\s*(-?\d+)", body, re.I)
    return int(m[1]) if m else None


def summarize(d, supplements=None):
    entries = ops(d)
    commands, edits, errors, reviews = [], [], [], []
    tests = []
    for entry in entries:
        step = entry["step"]
        cmd = entry["args"].get("CommandLine", "")
        body = (d / entry["output"]).read_text() if entry.get("output") else ""
        code = command_result(body)
        if cmd:
            commands.append((step, cmd, code))
            for test in TESTS:
                if re.search(r"\bnpm run " + re.escape(test) + r"(?=\s|[;&|]|$)", cmd):
                    tests.append((step, test, code))
        if entry["state"] != "DONE" or code not in (0, None):
            errors.append((step, entry["tool"], code))
        for path in entry.get("changed", {}):
            (reviews if path.startswith("review/") else edits).append((step, path))
    first = min([s for s, _ in edits], default=10**9)
    end = max([s for s, _ in edits], default=-1)
    pre = "\n".join(cmd for s, cmd, _ in commands if s < first)
    start = next((s for s, key, _ in tests if key == "check:focus" and s >= first), None)
    return dict(
        operations=len(entries),
        edits=edits,
        errors=errors,
        commands=commands,
        supplements=supplements or {},
        reviews=reviews,
        tests=tests,
        preflightBeforeWrite=bool(re.search(r"kijun\s+preflight\s+ui\s+--layout\s+shell", pre)),
        afterCheckEdits=[e for e in edits if start is not None and e[0] > start],
        afterLastWriteMissing=[t for t in TESTS if not any(s > end and key == t for s, key, _ in tests)],
    )


def audit(lab):
    checks = verify(lab)
    path = {}
    for label, value in checks.items():
        k, n = label[0], int(label[2:])
        d = lab / k / label[1:]
        path[label] = dict(seal=value, **summarize(d, expand(lab, k, n, d)))
    dump(lab / "path.json", path)
    return path


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("lab", type=Path)
    print("Verified drafts", len(audit(cli.parse_args().lab.resolve())))
