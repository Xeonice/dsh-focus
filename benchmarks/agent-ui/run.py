#!/usr/bin/env python3
"""Run one controlled, local-only Kijun comparison. macOS, Python 3.9+."""

import argparse
import datetime as dt
import difflib
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess as sp
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
PLAN = ("protocol.json", "brief.md", "round.md", "stages.json", "deployments.json", "permissions.json")
SLOTS = ("A", "B")
IGNORED = {
    ".git",
    ".tmp",
    ".DS_Store",
    "node_modules",
    "dist",
    "storybook-static",
    "test-results",
    "artifacts",
}
READONLY = (".agents", ".storybook", "vendor", "public")


def SHA(data):
    return hashlib.sha256(data).hexdigest()


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="milliseconds")


def dump(file, obj):
    file.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


def load(file):
    return json.loads(file.read_text())


def run(cmd, **kwargs):
    return sp.run(cmd, text=True, capture_output=True, check=True, **kwargs).stdout.strip()


def digest(file):
    with file.open("rb") as f:
        h = hashlib.sha256()
        for data in iter(lambda: f.read(1024 * 1024), b""):
            h.update(data)
    return h.hexdigest()


def files_under(root, *, work=False):
    for base, dirs, names in os.walk(root, followlinks=False):
        dirs[:] = sorted(set(dirs) - IGNORED) if work else sorted(dirs)
        for name in sorted(dirs + names):
            p = Path(base) / name
            if p.is_symlink():
                raise ValueError("Symlink refused in evidence: " + name)
            if p.is_file() and (not work or name not in IGNORED and not name.endswith(".log")):
                yield p.relative_to(root).as_posix(), p


def hashes(root, *, work=False):
    return {name: digest(path) for name, path in files_under(root, work=work)}


def observe_files(root, previous, checkpoint):
    """Read each file once. Consecutive tool completions can overlap writes."""
    current = {}
    for name, path in files_under(root, work=True):
        data = path.read_bytes()
        current[name] = SHA(data)
        if previous.get(name) != current[name]:
            target = checkpoint / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    changed = {
        k: current.get(k)
        for k in sorted(set(previous) | set(current))
        if previous.get(k) != current.get(k)
    }
    return current, changed


def fingerprint(items):
    return SHA(json.dumps(items, sort_keys=True).encode())


def plan(folder):
    p = load(folder / "protocol.json")
    assert p["replicas"] == list(SLOTS)
    if not (
        1 <= p["rounds"] <= 5
        and len(p["weights"]) == p["rounds"]
        and min(p["weights"]) > 0
        and sum(p["weights"]) == 100
        and sum(v[0] for v in p["scoring"].values()) == 100
    ):
        raise ValueError("Invalid round limit, weights or rubric")
    return p


def prompt(folder, n):
    p = plan(folder)
    if not 1 <= n <= p["rounds"]:
        raise ValueError("Round outside protocol")
    stage = load(folder / "stages.json")[int(n > 1)]
    return (
        (folder / "brief.md").read_text()
        + "\n"
        + (folder / "round.md").read_text().format(round=n, stage=stage)
    )


def seed(archive, dest):
    """Whitelist scaffolding, never import the example app or its browser config."""
    base = [
        "package.json",
        "package-lock.json",
        ".gitignore",
        ".storybook/main.ts",
        "tsconfig.json",
        "AGENTS.md",
        "kijun.json",
        "src/styles.d.ts",
        "public/kijun-icon.svg",
    ]
    with zipfile.ZipFile(archive) as z:
        extra = [
            name for name in z.namelist() if name.startswith((".agents/skills/kijun-design/", "vendor/"))
        ]
        for name in base + extra:
            if ".." in Path(name).parts or name.endswith("/"):
                raise ValueError("Unexpected starter path")
            out = dest / name
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(z.read(name))
    assert (dest / ".agents/skills/kijun-design/SKILL.md").exists()
    pkg = load(dest / "package.json")
    version = load(dest / "kijun.json")["version"]
    tar = dest / "vendor" / ("kijun-" + version + ".tgz")
    assert pkg["dependencies"]["@douglas-agent/kijun"] == "file:vendor/" + tar.name
    scripts = pkg["scripts"]
    scripts["preflight"] = "kijun preflight ui --layout shell --project --config kijun.browser.mjs"
    scripts.pop("test:ui", None)
    scripts["verify"] = " && ".join(
        "npm run " + k
        for k in ("check:focus", "preflight", "typecheck", "build", "build:storybook", "test:browser")
    )
    dump(dest / "package.json", pkg)
    (dest / "index.html").write_text("""<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <link rel="icon" type="image/svg+xml" href="./kijun-icon.svg" />
    <title>部署记录 · Kijun</title>
  </head>
  <body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
""")
    (dest / "vite.config.ts").write_text("export default { base: './' }\n")
    shutil.copyfile(HERE / "deployments.json", dest / "src/deployments.json")
    return dict(
        version=version,
        package=digest(tar),
        starter=digest(archive),
        lock=digest(dest / "package-lock.json"),
        skill=fingerprint(hashes(dest / ".agents")),
    )


def sandbox(f, blocked, locked):
    def paths(items):
        return "\n".join(
            "(subpath " + json.dumps(str(p.resolve()), ensure_ascii=False) + ")" for p in items
        )

    f.write_text(
        "(version 1)\n(allow default)\n(deny file-read* file-write*\n"
        + paths(blocked)
        + ")\n(deny file-write*\n"
        + paths(locked)
        + ")\n"
    )


def prepare(lab, archive, private):
    if list(lab.iterdir()):
        raise ValueError("Use an empty directory")
    if not lab.is_relative_to(REPO / "test-results") or lab == REPO / "test-results":
        raise ValueError("Run data belongs in a new local test-results/ subdirectory")
    p = plan(HERE)
    binary = Path(shutil.which("agy")).resolve()
    version = run([binary, "--version"])
    if version != p["cli"]:
        raise ValueError("CLI version changed; version the protocol explicitly")
    frozen = lab / "plan"
    frozen.mkdir()
    for name in (*PLAN, "run.py"):
        shutil.copyfile(HERE / name, frozen / name)
    for n in range(1, p["rounds"] + 1):
        (frozen / f"R{n}.txt").write_text(prompt(frozen, n))
    meta = seed(archive, lab / "seed")
    runtime = Path(tempfile.mkdtemp(prefix="kj-controller.", dir="/private/tmp"))
    fixed = runtime / "agy"
    shutil.copy2(binary, fixed)
    assert digest(fixed) == digest(binary) and run([fixed, "--version"]) == version
    node = Path(shutil.which("node")).resolve()
    roots = {k: Path(tempfile.mkdtemp(prefix="kj-app.", dir="/private/tmp")) for k in SLOTS}
    dump(
        lab / "runtime.json",
        dict(roots={k: str(v) for k, v in roots.items()}, runtime=str(runtime), node=str(node)),
    )
    common = hashes(lab / "seed")
    meta.update(
        created=now(),
        cli=version,
        binary=digest(fixed),
        node=run([node, "--version"]),
        npm=run(["npm", "--version"]),
        os=run(["sw_vers", "-productVersion"]),
        seed=fingerprint(common),
        plan=fingerprint(hashes(frozen)),
        protocol=p["id"],
    )
    dump(lab / "freeze.json", meta)
    for k, root in roots.items():
        (lab / k).mkdir()
        shutil.copytree(lab / "seed", root, dirs_exist_ok=True)
        (root / ".tmp").mkdir()
        (root / "review").mkdir()
        with (lab / k / "install.log").open("w") as log:
            sp.run(
                ["npm", "ci", "--offline", "--ignore-scripts", "--no-fund", "--no-audit"],
                cwd=root,
                stdout=log,
                stderr=sp.STDOUT,
                check=True,
            )
        assert hashes(root, work=True) == common
        assert load(root / "node_modules/@douglas-agent/kijun/package.json")["version"] == meta["version"]
    home = Path.home()
    blocked = [
        REPO,
        home / "orca/workspaces",
        home / ".ssh",
        home / ".aws",
        home / ".config/gh",
        home / ".npmrc",
        home / "Library/Application Support/orca/chat-scratch",
        home / "Library/Application Support/orca/agent-session-attachments",
        *Path(tempfile.gettempdir()).glob("orca-handoff-*"),
        *private,
    ]
    isolation = {}
    for k, root in roots.items():
        others = [v for v in Path("/private/tmp").glob("kj-app.*") if v != root]
        locked = (
            [root / x for x in common]
            + [root / n for n in READONLY]
            + [root / "node_modules/@douglas-agent/kijun"]
        )
        profile = runtime / (k + ".sb")
        sandbox(profile, blocked + others, locked)
        tests = {
            "self": root / "package.json",
            "peer": roots["B" if k == "A" else "A"] / "package.json",
            "repo": REPO / "package.json",
            "rubric": lab / "plan/protocol.json",
        }
        result = {}
        for label, path in tests.items():
            assert path.is_file()
            r = sp.run(
                ["/usr/bin/sandbox-exec", "-f", profile, "/usr/bin/stat", "-f", "%z", path],
                cwd=root,
                capture_output=True,
            )
            result[label] = r.returncode == 0
            assert result[label] == (label == "self"), r.stderr[:240]
        isolation[k] = dict(
            readable=result, profile=digest(profile), initial=fingerprint(hashes(root, work=True))
        )
    dump(lab / "isolation.json", isolation)
    print("Prepared", lab, meta["version"], meta["package"])


def redacted(text, root):
    s = text.replace(str(root), "$PROJECT").replace(str(Path.home()), "$HOME")
    s = re.sub(
        r"(?i)((?:auth(?:orization)?|api[_-]?key|password|access[_-]?token)\s*[=:]\s*)(?:Bearer\s+)?[^\s,;]+",
        r"\1[redacted]",
        s,
    )
    return re.sub(r"(?:gh[pousr]_|github_pat_|npm_|ctx7sk-|sk-proj-)[a-zA-Z0-9_-]{20,}", "[redacted]", s)


def snapshot(root, dest, before, previous, tracked):
    current = hashes(root, work=True)
    assert all(current.get(k) == v for k, v in tracked.items()), "Seed or dependency definitions changed"
    src = dest / "project"
    src.mkdir()
    patch = []
    for name in sorted(set(before) | set(current)):
        if name in current:
            path = src / name
            path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(root / name, path)
        if current.get(name) != before.get(name):

            def lines(base):
                return (
                    (base / name).read_text(errors="replace").splitlines()
                    if (base / name).exists()
                    else []
                )

            patch.extend(
                difflib.unified_diff(lines(previous), lines(src), "a/" + name, "b/" + name, lineterm="")
            )
    assert hashes(src, work=True) == current, "Source changed during copy"
    dump(dest / "files.json", current)
    (dest / "changes.diff").write_text("\n".join(patch) + "\n")
    return current


def collect(work, previous, dest):
    """Copy only evidence produced by this turn. Link to the client report files."""
    captured = []
    for report in sorted(work.glob("test-results/kijun-browser-*/report.json")):
        if report.is_symlink() or report.resolve().parent.parent != work / "test-results":
            raise ValueError("Unexpected browser path")
        if previous.get(report) != digest(report):
            out = dest / "browser" / report.parent.name
            hashes(report.parent)
            shutil.copytree(report.parent, out)
            captured.append(str(out.relative_to(dest)))
    return captured


def stream(cmd, root, out, expected, n, prompt_text, settings, env, previous):
    """Never persist raw model streams. Keep public tool events, outputs, costs and final answer."""
    start = now()
    init = result = None
    inputs, operations = [], []

    def safe(x):
        return json.loads(redacted(json.dumps(x, ensure_ascii=False), root))

    def record(line):
        events.write(json.dumps(line, ensure_ascii=False) + "\n")
        events.flush()

    (out / "outputs").mkdir()
    (out / "prompt.txt").write_text(prompt_text)
    with (out / "events.ndjson").open("w") as events, tempfile.TemporaryFile() as stderr:
        with sp.Popen(
            cmd, cwd=root, stdin=sp.DEVNULL, env=env, stdout=sp.PIPE, stderr=stderr, text=True
        ) as proc:
            try:
                for raw in proc.stdout:
                    e = json.loads(raw)
                    kind = e["event"]
                    data = e.get(kind, {})
                    line = dict(at=now(), round=n, event=kind)
                    if kind == "init":
                        cid = e["conversation_id"]
                        if (
                            init
                            or data.get("model") != settings["model"]
                            or Path(data["cwd"]).resolve() != root
                            or expected
                            and cid != expected
                        ):
                            raise RuntimeError("Refusing model, session or working directory drift")
                        init = dict(
                            id=cid,
                            model=data["model"],
                            effortFlag=settings["effort"],
                            effortReturned=data.get("effort"),
                            mode=data.get("permission_mode"),
                        )
                        if data.get("effort", settings["effort"]) != settings["effort"]:
                            raise RuntimeError("Effort changed")
                        record({**line, **init})
                    elif kind == "step_update":
                        if not init or data.get("conversation_id", init["id"]) != init["id"]:
                            raise RuntimeError("Unexpected step origin")
                        step, state, typ = data["step_index"], data["state"], data["step_type"]
                        line.update(
                            step=step, state=state, type=typ, seconds=data.get("duration_seconds")
                        )
                        if typ == "user_input" and state == "DONE":
                            inputs.append(step)
                            if len(inputs) > 1 or (step == 0) != (n == 1):
                                raise RuntimeError("Unexpected extra user input or prior context")
                        if typ == "tool":
                            t = data.get("tool_info", {})
                            name = t.get("name") or data.get("tool_name")
                            line.update(tool=name, args=safe(t.get("parameters", {})))
                            if state in ("DONE", "ERROR", "CANCELLED"):
                                if "output" in t or "error" in t:
                                    body = t.get("output", t.get("error"))
                                    if not isinstance(body, str):
                                        body = json.dumps(body, ensure_ascii=False, indent=2)
                                    target = out / "outputs" / f"{step}-{len(operations)}.txt"
                                    target.write_text(redacted(body, root))
                                    line.update(output=str(target.relative_to(out)), hash=digest(target))
                                previous, changes = observe_files(root, previous, out / "edits" / str(step))
                                line["changed"] = changes
                                operations.append(line)
                                print(n, step, state, name, ",".join(changes), flush=True)
                        if state != "ACTIVE" or typ == "tool":
                            record(line)
                    elif kind == "result":
                        if not init or data["conversation_id"] != init["id"]:
                            raise RuntimeError("Unconfirmed provider session")
                        result = {
                            k: data.get(k) for k in ("status", "duration_seconds", "num_turns", "usage")
                        }
                        (out / "response.md").write_text(redacted(data.get("response") or "", root))
                        record({**line, **result})
                    elif kind == "error":
                        record({**line, "error": safe(data)})
            except BaseException:
                proc.terminate()
                raise
        stderr.seek(0)
        (out / "stderr.txt").write_text(redacted(stderr.read().decode(errors="replace"), root))
    return dict(
        started=start,
        ended=now(),
        session=init,
        inputs=inputs,
        tools=len(operations),
        provider=result,
        exit=proc.returncode,
    )


def execute(lab, k):
    frozen = lab / "plan"
    p = plan(frozen)
    meta, rt = load(lab / "freeze.json"), load(lab / "runtime.json")
    root, runtime, node = Path(rt["roots"][k]), Path(rt["runtime"]), Path(rt["node"])
    fixed = runtime / "agy"
    before = tracked = hashes(lab / "seed")
    previous = lab / "seed"
    profile = runtime / (k + ".sb")
    assert meta["seed"] == fingerprint(tracked)
    assert load(lab / "isolation.json")[k]["profile"] == digest(profile)
    env = dict(
        HOME=str(Path.home()),
        USER=os.environ["USER"],
        LOGNAME=os.environ["USER"],
        LANG="en_US.UTF-8",
        TERM="dumb",
        PATH=str(node.parent) + ":/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
        SHELL="/bin/zsh",
        TMPDIR=str(root / ".tmp") + "/",
        NO_COLOR="1",
        KIJUN_BROWSER_CHANNEL="chrome",
        STORYBOOK_DISABLE_TELEMETRY="1",
        npm_config_offline="true",
        npm_config_cache=str(root / ".tmp/npm"),
    )
    if "PLAYWRIGHT_BROWSERS_PATH" in os.environ:
        env["PLAYWRIGHT_BROWSERS_PATH"] = os.environ["PLAYWRIGHT_BROWSERS_PATH"]
    cid = last = None
    for n in range(1, p["rounds"] + 1):
        out = lab / k / f"R{n}"
        assert digest(fixed) == meta["binary"] and run([node, "--version"]) == meta["node"]
        assert fingerprint(hashes(frozen)) == meta["plan"]
        if (out / "seal.json").exists():
            seal = load(out / "seal.json")
            assert seal["parent"] == last and seal["valid"] and seal["plan"] == meta["plan"]
            check = hashes(out)
            del check["seal.json"]
            assert fingerprint(check) == seal["evidence"]
            cid = seal["session"]["id"]
        else:
            out.mkdir()  # An interrupted or anomalous round cannot be silently retried.
            assert hashes(root, work=True) == before, "Changes between sealed turns"
            prompt_text = (frozen / f"R{n}.txt").read_text()
            assert prompt_text == prompt(frozen, n)
            reports = {f: digest(f) for f in root.glob("test-results/kijun-browser-*/report.json")}
            cmd = [
                "/usr/bin/sandbox-exec",
                "-f",
                str(profile),
                str(fixed),
                "--no-server",
                "--model",
                p["model"],
                "--effort",
                p["effort"],
                "--mode",
                p["mode"],
                "--settings",
                (frozen / "permissions.json").read_text(),
                "--output-format",
                "stream-json",
            ]
            if cid:
                cmd.extend(["--conversation", cid])
            cmd.extend(["--print", prompt_text])
            result = stream(cmd, root, out, cid, n, prompt_text, p, env, before)
            current = snapshot(root, out, before, previous, tracked)
            app = {k: v for k, v in current.items() if k.startswith("src/") and ".stories." not in k}
            result.update(
                round=n,
                parent=last,
                prompt=SHA(prompt_text.encode()),
                plan=meta["plan"],
                files=fingerprint(current),
                app=fingerprint(app),
                browser=collect(root, reports, out),
                selfReview=(out / f"project/review/R{n}.md").exists(),
            )
            result["valid"] = bool(
                result["session"]
                and result["provider"]
                and len(result["inputs"]) == 1
                and result["provider"]["status"] == "SUCCESS"
                and result["exit"] == 0
            )
            result["evidence"] = fingerprint(hashes(out))
            dump(out / "seal.json", result)
            if not result["valid"]:
                raise RuntimeError("Stopped on invalid turn. Do not replace or add turns to a trial.")
            cid = result["session"]["id"]
        last = digest(out / "seal.json")
        previous = out / "project"
        before = hashes(previous, work=True)
        print("sealed", k, n, last, flush=True)


def main():
    if not __debug__:
        raise SystemExit("Assertions required; do not use python -O")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lab", type=Path)
    sub = parser.add_subparsers(required=True, dest="action")
    prep = sub.add_parser("prepare")
    prep.add_argument("archive", type=Path)
    prep.add_argument("--block", action="append", default=[], type=Path)
    sub.add_parser("run").add_argument("slot", choices=SLOTS)
    args = parser.parse_args()
    lab = args.lab.resolve()
    if args.action == "prepare":
        prepare(lab, args.archive.resolve(), args.block)
    else:
        execute(lab, args.slot)


if __name__ == "__main__":
    main()
