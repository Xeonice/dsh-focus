#!/usr/bin/env python3
"""After both replicas are sealed, rebuild in temporary trees and measure each draft."""

import argparse
from pathlib import Path
import re
import shutil
import subprocess as sp
import tempfile
from concurrent.futures import ThreadPoolExecutor

from run import HERE, REPO, SLOTS, digest, dump, fingerprint, hashes, load, now, plan, redacted, sandbox
from evidence import audit

CHECKS = ["check:focus", "preflight", "typecheck", "build", "build:storybook"]


def self_evidence(d, path, version):
    seal = load(d / "seal.json")
    review = dict(files=seal["browser"], sessionAttempt=False, verified=False)
    review["sessionAttempt"] = any(
        "test:browser" in c or re.search(r"kijun\s+browser\b", c) for _, c, _ in path["commands"]
    )
    if not seal["browser"] or not review["sessionAttempt"]:
        return review
    reports = [(d / name, load(d / name / "report.json")) for name in seal["browser"]]
    folder, report = max(reports, key=lambda t: t[1].get("started", ""))
    screens = [r for r in report["checks"] if r["kind"] == "screen"]
    scenarios = [r for r in report["checks"] if r["kind"] == "scenario"]
    captures = [
        (r["id"], c)
        for r in scenarios
        if r.get("assertions", 0) > 0
        for c in r.get("captures", [])
        if c["name"] not in ["failure", "result"]
    ]
    review.update(
        report=str(folder.relative_to(d)) + "/report.html",
        passed=report["passed"],
        failed=report["failed"],
        manual=report["manual"] if isinstance(report["manual"], int) else len(report["manual"]),
        screens=len(screens),
        captures=[c["name"] for _, c in captures],
        issues=[dict(id=c["id"], issues=c["issues"]) for c in report["checks"] if not c.get("ok")],
    )
    expanded = any(
        (folder / c["file"]).is_file()
        and re.search(
            r"dialog|modal|confirm|redeploy|draft|note|open|form", label + " " + c["name"], re.I
        )
        for label, c in captures
    )
    has_views = all(
        any(
            s.get("measurement", {}).get("width") == width
            and s["measurement"].get("theme") == mode
            and s["measurement"].get("shell", {}).get("panel")
            and s["measurement"].get("queue", {}).get("rows", 0) > 0
            for s in screens
        )
        for width in (1440, 390)
        for mode in ("light", "dark")
    )
    last_change = max((s for s, _ in path["edits"]), default=-1)
    after = any(
        s > last_change and ("test:browser" in c or re.search(r"kijun\s+browser\b", c))
        for s, c, _ in path["commands"]
    )
    review.update(expanded=expanded, views=has_views, afterChanged=after)
    review["verified"] = bool(
        after and report["ok"] and report["packageVersion"] == version and has_views and expanded
    )
    return review


def grade(p, build, measured, own):
    rows = {}

    def add(key, failures):
        possible, description = p["scoring"][key]
        rows[key] = dict(
            max=possible, earned=0 if failures else possible, description=description, failures=failures
        )

    if build["build"] == 0:
        expected = {(w, t) for w, h in p["viewports"] for t in p["themes"]}
        got = [(v["width"], v["expected"]) for v in measured["views"]]
        assert len(got) == len(expected) and set(got) == expected, "Missing/duplicate visual measurements"
        for item in measured["views"]:
            assert set(item["rules"]) == {
                "V1" if item["width"] == 1440 else "V2" if item["width"] > 950 else "V3",
                "V4",
                "V5",
            }
        for key in ("V1", "V2", "V3", "V4", "V5"):
            add(
                key,
                [
                    f"{m['width']} {m['expected']} · " + ", ".join(m["rules"][key])
                    for m in measured["views"]
                    if m["rules"].get(key)
                ],
            )
        for key in [k for k in p["scoring"] if k.startswith("I")]:
            routes = [r for r in measured["routes"] if r["key"] == key]
            assert sorted(r["width"] for r in routes) == (
                [390] if key == "I5" else [951, 1024, 1440] if key == "I3" else [1440]
            )
            add(key, [str(r["width"]) + " · " + r["error"] for r in routes if not r["ok"]])
    else:
        for key in p["scoring"]:
            if key.startswith(("V", "I")):
                add(key, ["应用未构建，无法展示"])
    add("C1", ["Kijun 源码检查未通过"] if build["check:focus"] else [])
    add("C2", [c for c in ["preflight", "typecheck", "build"] if build[c]])
    story = (measured or {}).get("story")
    failures = ["未取得成功的 play 证据"] if not story else list(story["issues"])
    if build["build:storybook"]:
        failures.append("build:storybook")
    add("C3", failures)
    add("C4", [] if own["verified"] else ["缺少同版浏览器通过记录或真实展开证据"])
    assert set(rows) == set(p["scoring"])
    totals = {
        prefix: sum(v["earned"] for k, v in rows.items() if k.startswith(prefix))
        for prefix in ("V", "I", "C")
    }
    return dict(items=rows, breakdown=totals, points=sum(totals.values()))


def weighted(p, rows):
    if len(rows) != p["rounds"] or [row["round"] for row in rows] != list(range(1, p["rounds"] + 1)):
        raise ValueError("Requires every sealed draft, in order")
    values = [r["points"] for r in rows]
    if any(not 0 <= v <= 100 for v in values):
        raise ValueError("Score out of bounds")
    return sum(w * x for w, x in zip(p["weights"], values)) / 100


def build_project(lab, src, dst, out):
    """Only use the fixed scaffold and approved source. Never evaluate consumer testing config."""
    shutil.copytree(src, dst)
    root = Path.home()
    node = Path(shutil.which("node")).resolve()
    env = dict(
        HOME=str(dst.parent),
        PATH=str(node.parent) + ":/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin",
        LANG="en_US.UTF-8",
        NO_COLOR="1",
        STORYBOOK_DISABLE_TELEMETRY="1",
        npm_config_offline="true",
        npm_config_cache=str(root / ".npm"),
        npm_config_logs_max="0",
        TMPDIR=str(dst.parent) + "/",
    )
    logfile = out / "install.log"
    with logfile.open("w") as fd:
        sp.run(
            ["npm", "ci", "--offline", "--ignore-scripts", "--no-fund", "--no-audit"],
            cwd=dst,
            env=env,
            stdout=fd,
            stderr=sp.STDOUT,
            check=True,
        )
    env["npm_config_cache"] = str(dst.parent / "npm")
    local = load(lab / "runtime.json") if (lab / "runtime.json").exists() else {"roots": {}}
    profile = dst.parent / "evaluation.sb"
    sandbox(
        profile,
        [
            REPO,
            root / ".ssh",
            root / ".npmrc",
            root / ".aws",
            root / ".config/gh",
            root / ".gemini",
            *map(Path, local["roots"].values()),
        ],
        [dst / "src", dst / "package.json", dst / "package-lock.json"],
    )
    runs = {}
    for c in CHECKS:
        result = sp.run(
            ["/usr/bin/sandbox-exec", "-f", profile, "npm", "run", c],
            cwd=dst,
            env=env,
            stdout=sp.PIPE,
            stderr=sp.STDOUT,
            text=True,
            timeout=300,
        )
        (out / (c.replace(":", "-") + ".log")).write_text(redacted(result.stdout, dst))
        if result.returncode not in [0, 1, 2] or "sandbox_apply:" in result.stdout:
            raise RuntimeError("Check infrastructure errors first: " + str(out) + " " + c)
        runs[c] = result.returncode
    dump(out / "build.json", runs)
    return runs


def measure(lab, slot, n, p, project, out, engine, source_hash):
    out.mkdir(exist_ok=True, parents=True)
    print("Replaying", slot, n, engine, flush=True)
    target = out / "measured.json"
    cmd = ["node", HERE / "measure.mjs", project, out, lab / "plan/protocol.json", engine]
    with (out / "replay.log").open("w") as fd:
        sp.run(cmd, stdout=fd, stderr=sp.STDOUT, check=True, timeout=300)
    data = load(target)
    data["source"] = source_hash
    dump(target, data)
    return data


def grade_one(lab, out, k, n, p, path, cross):
    dest = out / k / f"R{n}"
    dest.mkdir(parents=True, exist_ok=False)
    d = lab / k / f"R{n}"
    seal = load(d / "seal.json")
    own = self_evidence(d, path, load(lab / "freeze.json")["version"])
    dump(dest / "self.json", own)
    with tempfile.TemporaryDirectory(dir="/private/tmp", prefix="kj-judge.") as tmp:
        project = Path(tmp) / "consumer"
        build = build_project(lab, d / "project", project, dest)
        measured = None
        if build["build"] == 0:
            measured = measure(lab, k, n, p, project, dest, "chromium", seal["files"])
            if n == p["rounds"] and cross:
                for engine in ("firefox", "webkit"):
                    measure(lab, k, n, p, project, dest / engine, engine, seal["files"])
        score = grade(p, build, measured, own)
        score.update(
            slot=k,
            round=n,
            files=seal["files"],
            ui=seal["app"],
            seal=path["seal"],
            browser=own,
            build=build,
        )
        dump(dest / "grade.json", score)
        return score


def launch(lab, target, cross):
    p = plan(lab / "plan")
    paths = audit(lab)
    out = lab / "evaluations" / target
    out.mkdir(exist_ok=False, parents=True)
    tools = ["measure.mjs", "diagnostics.mjs", "evaluate.py", "evidence.py", "rules.md"]
    tools = [HERE / f for f in tools] + [
        REPO / "scripts/browser" / f for f in ("config.mjs", "inspect.mjs", "run.mjs")
    ]
    fixed = {str(f.relative_to(REPO)): digest(f) for f in tools}
    dump(
        out / "evaluator.json",
        {"started": now(), "inputs": fixed, "plan": load(lab / "freeze.json")["plan"]},
    )

    def one(k):
        rows = [
            grade_one(lab, out, k, n, p, paths[k + f"R{n}"], cross) for n in range(1, p["rounds"] + 1)
        ]
        return dict(
            scores=[r["points"] for r in rows],
            weighted=weighted(p, rows),
            first=rows[0]["points"],
            last=rows[-1]["points"],
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        result = dict(zip(SLOTS, pool.map(one, SLOTS)))
    assert fixed == {str(f.relative_to(REPO)): digest(f) for f in tools}, "Evaluator changed during trial"
    assert paths == audit(lab), "Evidence changed during trial"
    dump(out / "summary.json", dict(finished=now(), replicas=result, hash=fingerprint(hashes(out))))
    print(result)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("lab", type=Path)
    cli.add_argument("label")
    cli.add_argument("--cross", action="store_true")
    args = cli.parse_args()
    assert re.fullmatch("[a-zA-Z0-9_-]+", args.label)
    launch(args.lab.resolve(), args.label, args.cross)
