#!/usr/bin/env python3
"""Make the private, browsable comparison. Only include observable tool calls."""

from pathlib import Path
import argparse
import json
import re
import subprocess as sp
from run import HERE, SLOTS, digest, hashes, fingerprint, load, dump, plan
from evidence import audit, ops, command_result


def operation(line, folder, extra):
    i = line["step"]
    tool = line["tool"]
    args = line["args"]
    command = args.get("CommandLine")
    detail = command or args.get("Path") or args.get("TargetFile") or json.dumps(args, ensure_ascii=False)
    preview = (folder / line["output"]).read_text() if line.get("output") else ""
    code = command_result(preview) if command else None
    if line["state"] != "DONE" or code not in (0, None):
        category = "异常"
    elif command and not re.search(r"\bkijun\s+(?:show|token|find)\b", command):
        category = "命令"
    elif line["changed"] or tool in ["write_file", "edit_file"]:
        category = "写入"
    else:
        category = "检索"
    media = None
    match = re.search(r"test-results/(kijun-browser-[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+\.png)$", detail)
    if match:
        for location in folder.parent.glob("R*/browser/" + match[1]):
            if location.is_file():
                media = str(location.relative_to(folder.parents[1]))
    return dict(
        media=media,
        step=i,
        at=line["at"],
        category=category,
        name=tool,
        subject=detail,
        code=code,
        seconds=line["seconds"],
        changed=list(line["changed"]),
        output=line.get("output"),
        raw=extra.get(i, {}).get("path"),
        status=line["state"],
    )


def draft(lab, measurements, slot, n, summary):
    d = lab / slot / f"R{n}"
    result = measurements / slot / f"R{n}"
    grade = load(result / "grade.json")
    assert grade["seal"] == digest(d / "seal.json")
    meta = load(d / "seal.json")
    evidence = load(result / "measured.json") if (result / "measured.json").exists() else {}
    if evidence:
        assert evidence["source"] == meta["files"]
    switches = ["firefox", "webkit"]

    def compact(r):
        return dict(
            version=r["version"],
            states=len(r["views"]),
            interactions=len(r["routes"]),
            failed=[f"{a['key']} · {a['width']}" for a in r["routes"] if not a["ok"]],
            warnings=sum(len(a.get("errors", [])) for a in r["routes"] + r["views"]),
            visual=[
                f"{a['expected']} {a['width']} · {key}"
                for a in r["views"]
                for key, issues in a["rules"].items()
                if issues
            ],
        )

    cross = {
        e: compact(load(result / e / "measured.json"))
        for e in switches
        if (result / e / "measured.json").is_file()
    }
    if evidence:
        cross = {"chromium": compact(evidence), **cross}
    screenshots = {file.stem: str(file.relative_to(lab)) for file in result.glob("*.png")}
    queue_shot = lab / "queue-return" / f"{slot}R{n}-chromium.png"
    if queue_shot.is_file():
        screenshots["back"] = str(queue_shot.relative_to(lab))
    recording = lab / "walkthrough" / (slot + ".webm")
    views = evidence.get("views", [])
    items = [operation(event, d, summary["supplements"]) for event in ops(d)]
    return dict(
        **grade,
        materials=str(result.relative_to(lab)),
        snap=str(d.relative_to(lab)),
        operations=items,
        images=screenshots,
        recording=str(recording.relative_to(lab))
        if n == len(list((lab / slot).glob("R*"))) and recording.exists()
        else None,
        result=meta["provider"],
        start=meta["started"],
        end=meta["ended"],
        session=meta["session"]["id"][:8],
        selfReview=meta["selfReview"],
        play=evidence.get("story"),
        executable=(result / "page.html").is_file(),
        cross=cross,
        reviewed=summary["reviews"],
        afterCheckEdits=summary["afterCheckEdits"],
        missing=summary["afterLastWriteMissing"],
        preflightBeforeWrite=summary["preflightBeforeWrite"],
        facts=evidence.get("business"),
        incomplete=sum(sum(c["count"] for c in r["axe"]["manual"]) for r in views),
        unresolved=sum(len(r["contrast"]["unresolved"]) for r in views),
    )


def build(lab, name):
    assert re.fullmatch("[a-zA-Z0-9_-]+", name)
    path = audit(lab)
    p = plan(lab / "plan")
    target = lab / "evaluations" / name
    summary = load(target / "summary.json")
    tree = hashes(target)
    del tree["summary.json"]
    assert fingerprint(tree) == summary["hash"], "Only render the unchanged evaluation"
    data = {
        k: [draft(lab, target, k, n, path[k + f"R{n}"]) for n in range(1, p["rounds"] + 1)] for k in SLOTS
    }
    notes = load(lab / "analysis.json") if (lab / "analysis.json").is_file() else {}
    model = dict(
        plan=p,
        lock=load(lab / "freeze.json"),
        reviews=data,
        summary=summary["replicas"],
        assessment=name,
        notes=notes,
    )
    dump(lab / "report-data.json", model)
    sp.run(["node", HERE / "report.mjs", lab], check=True)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("lab", type=Path)
    cli.add_argument("label")
    args = cli.parse_args()
    build(args.lab.resolve(), args.label)
