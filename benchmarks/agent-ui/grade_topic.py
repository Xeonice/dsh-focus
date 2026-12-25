"""Rebuild sealed single-page trials. Never run a consumer browser config in the judge."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import tempfile

from evaluate import build_project, self_evidence, weighted
from evidence import audit
from run import HERE, REPO, SLOTS, digest, dump, fingerprint, hashes, load, now, plan
from topic import validate


def tooling():
    files = [HERE / n for n in (
        "measure-topic.mjs", "measure.mjs", "topic.py", "run.py", "grade_topic.py",
        "evaluate.py", "evidence.py", "diagnostics.mjs"
    )] + sorted((REPO / "scripts/browser").glob("*.mjs"))
    return {str(f.relative_to(REPO)): digest(f) for f in files}


def self_check(d, actions, version):
    own = self_evidence(d, actions, version)
    if not own.get("report"):
        return own
    report_path = d / Path(own["report"]).parent / "report.json"
    report = load(report_path)
    screens = {(
        r.get("measurement", {}).get("width"),
        r.get("measurement", {}).get("theme"),
    ) for r in report["checks"] if r["kind"] == "screen" and r["ok"]}
    views = all((w, t) in screens for w in (390, 1440) for t in ("light", "dark"))
    scenario = any(
        r["kind"] == "scenario" and r["ok"] and r.get("assertions", 0)
        and any(c["name"] not in {"result", "failure"} and (report_path.parent / c["file"]).is_file()
                for c in r.get("captures", []))
        for r in report["checks"]
    )
    own.update(views=views, expanded=scenario, verified=bool(
        views and scenario and report["ok"] and own.get("afterChanged") and report["packageVersion"] == version
    ))
    return own


def grade(p, build, own, m):
    views = m.get("views", [])
    complete = len(views) == len(p["themes"]) * len(p["viewports"])
    ok = {
        "V1": complete and all(v.get("frame", {}).get("ok") for v in views),
        "V2": complete and all(v["ok"] and not v["colors"] and not any(
            r["impact"] in {"serious", "critical"} or r["id"] == "color-contrast"
            for r in v["a11y"]["issues"]
        ) for v in views),
        "C1": build["check:focus"] == 0,
        "C2": all(build[k] == 0 for k in ("preflight", "typecheck", "build")),
        "C3": build["build:storybook"] == 0 and m.get("story", {}).get("ok", False),
        "C4": own["verified"],
        **{k: v["ok"] for k, v in m.get("checks", {}).items()},
    }
    items = {
        k: dict(earned=w if ok.get(k) else 0, max=w, label=label)
        for k, (w, label) in p["scoring"].items()
    }
    return {"items": items, "points": sum(row["earned"] for row in items.values())}


def evaluate(lab, label):
    assert label.isidentifier()
    p = plan(lab / "plan")
    seals = validate(lab)
    entries = audit(lab)
    fixed = load(lab / "freeze.json")
    out = lab / "evaluations" / label
    out.mkdir(parents=True, exist_ok=False)
    pinned = tooling()
    dump(out / "evaluator.json", dict(plan=fixed["plan"], inputs=pinned, started=now()))

    def one(k):
        results = []
        for n in range(1, p["rounds"] + 1):
            name = f"R{n}"
            d, target = lab / k / name, out / k / name
            target.mkdir(parents=True)
            seal = load(d / "seal.json")
            own = self_check(d, entries[k + name], fixed["version"])
            dump(target / "self.json", own)
            with tempfile.TemporaryDirectory(dir="/private/tmp", prefix="kj-judge.") as temp:
                project = Path(temp) / "consumer"
                builds = build_project(lab, d / "project", project, target)
                measured = {}
                if builds["build"] == 0:
                    engines = ["chromium"]
                    if n == p["rounds"]:
                        engines.extend(["firefox", "webkit"])
                    for engine in engines:
                        print("Measuring", k, n, engine, flush=True)
                        dest = target if engine == "chromium" else target / engine
                        dest.mkdir(exist_ok=True)
                        with (dest / "replay.log").open("w") as log:
                            subprocess.run(
                                ["node", HERE / "measure-topic.mjs", project, dest, lab / "plan/protocol.json", engine],
                                stdout=log, stderr=subprocess.STDOUT, timeout=230, check=True,
                            )
                        m = load(dest / "measured.json")
                        m["source"] = seal["files"]
                        dump(dest / "measured.json", m)
                        if engine == "chromium":
                            measured = m
            score = grade(p, builds, own, measured)
            score.update(slot=k, round=n, seal=seals[k + name], browser=own,
                         files=seal["files"], ui=seal["app"], build=builds)
            results.append(score)
            dump(target / "grade.json", score)
        return dict(scores=[v["points"] for v in results], weighted=weighted(p, results),
                    first=results[0]["points"], last=results[-1]["points"])

    with ThreadPoolExecutor(max_workers=len(SLOTS)) as executor:
        result = dict(zip(SLOTS, executor.map(one, SLOTS)))
    assert tooling() == pinned and validate(lab) == seals
    dump(out / "summary.json", dict(finished=now(), replicas=result, hash=fingerprint(hashes(out))))
    print(result)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lab", type=Path)
    parser.add_argument("label", default="final", nargs="?")
    args = parser.parse_args()
    evaluate(args.lab.resolve(), args.label)
