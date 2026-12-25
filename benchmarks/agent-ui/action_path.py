#!/usr/bin/env python3
"""Describe observed tools and page preflights without modifying trials or their scoring."""
import argparse
import json
import shlex
from pathlib import Path

from evidence import ops
from run import load


def commands(line):
    """Read direct CLI calls only. Do not execute shell syntax or infer success in a pipeline."""
    try:
        stream = shlex.shlex(line, posix=True, punctuation_chars="|;&")
        stream.whitespace_split = True
        tokens = list(stream)
    except ValueError:
        return
    current = []
    for token in [*tokens, ";"]:
        if token not in ("&&", ";", "||", "|", "&"):
            current.append(token)
            continue
        part, current = current, []
        if part[:2] == ["npx", "--no-install"]:
            part = part[2:]
        if not part or part[0] not in ("kijun", "./node_modules/.bin/kijun", "node_modules/.bin/kijun"):
            continue
        yield part[1:]


def lookup(args):
    if args[:2] != ["preflight", "ui"] or "--help" in args:
        return None
    values = {}
    for index, field in enumerate(args[2:], start=2):
        if field not in ("--layout", "--page", "--frame", "--content"):
            continue
        if index + 1 < len(args) and not args[index + 1].startswith("-"):
            values[field[2:]] = args[index + 1]
    if values:
        return values


def summarize(draft, recorded):
    steps = []
    first = min((n for n, _ in recorded["edits"]), default=None)
    exits = {n: rc for n, _, rc in recorded["commands"]}
    for event in ops(draft):
        step = event["step"]
        args = event["args"]
        cmd = args.get("CommandLine", "")
        calls = list(commands(cmd))
        plans = [p for call in calls if (p := lookup(call))]
        before = bool(first is not None and step < first)
        path = args.get("Path", "").removeprefix("$PROJECT/")
        files = list(event.get("changed", {}))
        read = any(c and c[0] in ("show", "token", "find", "list") for c in calls)
        tests = [test for s, test, _ in recorded["tests"] if s == step]
        if files:
            kind = "review" if all(x.startswith("review/") for x in files) else "edit"
        elif plans:
            kind = "plan"
        elif tests:
            kind = "check"
        elif read:
            kind = "lookup"
        else:
            kind = "command" if cmd else "read"
        steps.append(dict(
            step=step, time=event.get("at"), tool=event["tool"], state=event["state"], kind=kind,
            command=cmd, file=path, changed=files, output=event.get("output"),
            beforeEdit=before, declarations=plans, tests=tests, commandExit=exits.get(step)
        ))
    if len(steps) != recorded["operations"]:
        raise ValueError(f"Operation count mismatch in {draft}")
    return dict(
        seal=recorded["seal"], firstEdit=first,
        beforeWrite=[dict(step=r["step"], options=plan, commandExit=r["commandExit"])
                     for r in steps if r["beforeEdit"] for plan in r["declarations"]],
        steps=steps,
    )


def report(lab):
    observations = load(lab / "path.json")
    return {k: summarize(lab / k[0] / k[1:], row) for k, row in observations.items()}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("lab", type=Path)
    print(json.dumps(report(cli.parse_args().lab.resolve()), ensure_ascii=False, indent=2))
