#!/usr/bin/env python3
"""Prepare supplemental single-page studies without changing the deployment experiment."""

import argparse
import shutil
import tempfile
import zipfile
from pathlib import Path

import run
from evidence import verify


def starter(source, path):
    if source.is_file():
        return source
    # If a historic starter zip was not retained, recover only its signed-off
    # scaffold. Do not read back any files produced by a previous participant.
    old = run.load(source / "freeze.json")
    seed = source / "seed"
    files = run.hashes(seed)
    assert run.fingerprint(files) == old["seed"]
    assert files[f"vendor/kijun-{old['version']}.tgz"] == old["package"]
    with zipfile.ZipFile(path, "w") as z:
        for name in files:
            z.writestr(zipfile.ZipInfo(name), (seed / name).read_bytes())
    return path


def prepare(lab, name, source, blocked):
    if not __debug__:
        raise SystemExit("Assertions required")
    here = run.HERE
    root = here / "topics"
    topic = root / name
    before = run.seed
    original_plan = run.PLAN
    with tempfile.TemporaryDirectory(dir=run.REPO / "test-results") as temporary:
        plan = Path(temporary)
        for filename in ["stages.json", "round.md", "permissions.json", "run.py", "topic.py"]:
            shutil.copyfile(here / filename, plan / filename)
        for filename in ["service.ts", "deployments.json"]:
            shutil.copyfile(topic / filename, plan / filename)
        (plan / "brief.md").write_text(
            (topic / "brief.md").read_text() + "\n" + (root / "constraints.md").read_text()
        )
        p = {**run.plan(here), **run.load(topic / "topic.json")}
        run.dump(plan / "protocol.json", p)
        for f in ["measure-topic.mjs", "grade_topic.py"]:
            shutil.copyfile(here / f, plan / f)
        archive = starter(source, plan / "recovered.zip")

        def seed(z, dest):
            meta = before(z, dest)
            if source.is_dir():
                # The recovered archive must seed exactly the original environment
                # except for inputs replaced by the new independent task.
                for key, digest in run.hashes(dest).items():
                    if key != "src/deployments.json":
                        assert digest == run.digest(source / "seed" / key), key
                meta["recoveredFrom"] = run.load(source / "freeze.json")["seed"]
            shutil.copyfile(plan / "service.ts", dest / "src/service.ts")
            pkg = run.load(dest / "package.json")
            pkg["scripts"]["preflight"] = pkg["scripts"]["preflight"].replace(
                "--layout shell", "--layout standalone"
            )
            run.dump(dest / "package.json", pkg)
            index = dest / "index.html"
            index.write_text(index.read_text().replace("部署记录", p["title"]))
            return meta

        try:
            run.HERE, run.seed = plan, seed
            run.PLAN += ("service.ts", "topic.py", "measure-topic.mjs", "grade_topic.py")
            run.prepare(lab, archive, blocked)
        finally:
            run.HERE, run.seed, run.PLAN = here, before, original_plan


def validate(lab):
    frozen = lab / "plan"
    p = run.plan(frozen)
    assert p["id"] in {"query-01", "review-01"}
    for name in ["run.py", "topic.py", "measure-topic.mjs", "grade_topic.py"]:
        assert run.digest(frozen / name) == run.digest(run.HERE / name), name
    for name in ["service.ts", "deployments.json"]:
        assert run.digest(frozen / name) == run.digest(lab / "seed/src" / name)
    return verify(lab)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lab", type=Path)
    parser.add_argument("topic", choices=["query", "review"])
    parser.add_argument("starter", type=Path, help="Starter zip or previously frozen seed directory's parent")
    parser.add_argument("--block", action="append", default=[], type=Path)
    args = parser.parse_args()
    prepare(args.lab.resolve(), args.topic, args.starter.resolve(), args.block)
