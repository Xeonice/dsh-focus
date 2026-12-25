"""Local regression tests. Never starts a model or imports a consumer config."""

from pathlib import Path
import copy
import json
import shutil
import tempfile
import unittest

from run import HERE, PLAN, SHA, digest, dump, fingerprint, hashes, load, plan, prompt, redacted
from evidence import verify, command_result
from evaluate import grade, weighted
from compare import delta
from checkpoints import apply_event
from run import observe_files


def fixture_lab(lab):
    frozen = lab / "plan"
    frozen.mkdir()
    for name in PLAN:
        shutil.copy(HERE / name, frozen / name)
    p = plan(frozen)
    ref = fingerprint(hashes(frozen))
    (lab / "seed").mkdir()
    dump(lab / "freeze.json", dict(seed=fingerprint({}), plan=ref))
    dump(
        lab / "isolation.json",
        {
            k: dict(
                initial=fingerprint({}), readable=dict(self=True, peer=False, repo=False, rubric=False)
            )
            for k in "AB"
        },
    )
    for k in "AB":
        previous = None
        for n in range(1, p["rounds"] + 1):
            d = lab / k / f"R{n}"
            (d / "project").mkdir(parents=True)
            (d / "prompt.txt").write_text(prompt(frozen, n))
            dump(d / "files.json", {})
            events = [
                dict(id=k, event="init"),
                dict(event="step_update", type="user_input", step=n - 1, state="DONE"),
                dict(event="result"),
            ]
            (d / "events.ndjson").write_text("".join(json.dumps(line) + "\n" for line in events))
            dump(
                d / "seal.json",
                dict(
                    round=n,
                    session=dict(id=k, model=p["model"], effortFlag=p["effort"], effortReturned=None),
                    parent=previous,
                    evidence=fingerprint(hashes(d)),
                    files=fingerprint({}),
                    valid=True,
                    prompt=SHA(prompt(frozen, n).encode()),
                    plan=ref,
                    inputs=[n - 1],
                    tools=0,
                    exit=0,
                    provider=dict(status="SUCCESS"),
                ),
            )
            previous = digest(d / "seal.json")


def sample():
    p = plan(HERE)
    views = []
    for width, _ in p["viewports"]:
        for t in p["themes"]:
            key = "V1" if width == 1440 else "V2" if width > 950 else "V3"
            views.append(dict(width=width, expected=t, rules={key: [], "V4": [], "V5": []}))
    routes = [
        dict(key=key, width=w, ok=True)
        for key in p["scoring"]
        if key[0] == "I"
        for w in ([390] if key == "I5" else [1440, 1024, 951] if key == "I3" else [1440])
    ]
    return (
        p,
        dict.fromkeys(["check:focus", "typecheck", "preflight", "build", "build:storybook"], 0),
        dict(views=views, routes=routes, story={"issues": []}),
        dict(verified=True),
    )


class Protocol(unittest.TestCase):
    def test_fixed_prompt(self):
        self.assertEqual(plan(HERE)["model"], "gemini-4-neon-high")
        self.assertEqual(plan(HERE)["effort"], "high")
        self.assertIn("部署记录", prompt(HERE, 1))
        for n in range(2, 6):
            self.assertEqual(
                prompt(HERE, 2).replace("第 2/5", "第 */5").replace("R2.md", "R*.md"),
                prompt(HERE, n).replace(f"第 {n}/5", "第 */5").replace(f"R{n}.md", "R*.md"),
            )
        for n in [0, 6, 7]:
            with self.assertRaises(ValueError):
                prompt(HERE, n)

    def test_revision_guard(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t)
            fixture_lab(d)
            self.assertEqual(len(verify(d)), 10)
            for key, value in [("id", "A"), ("effortFlag", "medium"), ("model", "fallback")]:
                file = d / "B/R1/seal.json"
                original = file.read_text()
                meta = load(file)
                meta["session"][key] = value
                dump(file, meta)
                with self.assertRaises(AssertionError):
                    verify(d)
                file.write_text(original)
            (d / "A/R6").mkdir()
            with self.assertRaises(AssertionError):
                verify(d)
            (d / "A/R6").rmdir()
            (d / "A/R2/project/foreign.tsx").write_text("untracked")
            with self.assertRaises(AssertionError):
                verify(d)

    def test_symlink_refused(self):
        with tempfile.TemporaryDirectory() as t:
            (Path(t) / "leak").symlink_to(HERE)
            with self.assertRaises(ValueError):
                hashes(Path(t), work=True)

    def test_only_evidence_changes_scores(self):
        p, commands, observation, selfcheck = sample()
        first = grade(p, commands, observation, selfcheck)
        self.assertEqual(first["points"], 100)
        self.assertEqual(first["breakdown"], {"V": 40, "I": 40, "C": 20})
        observation["business"] = {"ok": False}
        observation["diagnostics"] = {"shadows": ["something"]}
        self.assertEqual(grade(p, commands, observation, selfcheck), first)
        selfcheck["verified"] = False
        self.assertEqual(grade(p, commands, observation, selfcheck)["points"], 96)
        observation["views"][0]["rules"]["V1"] = ["panel-width"]
        observation["views"][1]["rules"]["V1"] = ["panel-width"]
        self.assertEqual(grade(p, commands, observation, selfcheck)["points"], 88)
        observation["routes"][0].update(ok=False, error="missing")
        self.assertEqual(grade(p, commands, observation, selfcheck)["points"], 83)
        commands["build"] = 1
        self.assertEqual(grade(p, commands, None, selfcheck)["points"], 6)

    def test_missing_data_does_not_pass(self):
        p, c, m, a = sample()
        m["views"][1] = m["views"][0]
        with self.assertRaises(AssertionError):
            grade(p, c, m, a)
        p, c, m, a = sample()
        m["routes"].pop()
        with self.assertRaises(AssertionError):
            grade(p, c, m, a)

    def test_all_rounds(self):
        rows = [dict(round=i + 1, points=v) for i, v in enumerate([0, 50, 75, 80, 100])]
        self.assertEqual(weighted(plan(HERE), rows), 72.5)
        for bad in [rows[:4], rows + rows[:1], list(reversed(rows))]:
            with self.assertRaises(ValueError):
                weighted(plan(HERE), bad)

    def test_comparison_control(self):
        row = dict(first=50, last=90, weighted=70, scores=[50, 60, 70, 80, 90])
        before = dict(
            setup=dict(binary="a", chrome=100), treatment={}, result={"A": row, "B": row}, drafts={}
        )
        after = copy.deepcopy(before)
        self.assertEqual(delta(before, after)["replicas"]["A"]["weighted"], 0)
        after["setup"]["chrome"] = 101
        with self.assertRaises(ValueError):
            delta(before, after)

    def test_tool_done_is_not_command_success(self):
        self.assertEqual(command_result("Command exited with code 71."), 71)
        self.assertEqual(command_result("Duration: 13s\nCommand exited with code 1."), 1)
        self.assertIsNone(command_result("Command running."))
        self.assertNotIn(" 123", redacted("Authorization: Bearer 123", HERE))


class ObservationReplay(unittest.TestCase):
    def test_observation_preserves_original_bytes_when_next_save_starts(self):
        with tempfile.TemporaryDirectory() as t:
            draft = Path(t).resolve()
            root = draft / "consumer"
            root.mkdir()
            changed = root / "candidate"
            changed.write_bytes(b"old")
            (root / "removed").write_bytes(b"removed")
            (root / "same").write_bytes(b"same")
            original = hashes(root, work=True)
            (root / "removed").unlink()
            changed.write_bytes(b"one")
            output = draft / "edits/1"
            current, edited = observe_files(root, original, output)
            changed.write_bytes(b"two")
            self.assertEqual(edited, {"candidate": SHA(b"one"), "removed": None})
            self.assertEqual(hashes(output), {"candidate": current["candidate"]})
            self.assertEqual((output / "candidate").read_bytes(), b"one")
            _, edited = observe_files(root, current, draft / "edits/2")
            self.assertEqual(edited, {"candidate": SHA(b"two")})

    def test_needs_exact_observation_and_next_digest(self):
        with tempfile.TemporaryDirectory() as t:
            draft = Path(t).resolve()
            root = draft / "consumer"
            root.mkdir()
            copied = draft / "edits/4/example"
            copied.parent.mkdir(parents=True)
            original, middle, last = b"a\nb\nc\n", b"aa\nb\nc\n", b"aa\nb\ncc\n"
            work = root / "example"
            work.write_bytes(original)
            copied.write_bytes(last)
            current = dict(step=4, changed={"example": SHA(middle)})
            next_step = dict(step=5, changed={"example": SHA(last)})
            with self.assertRaises(ValueError):
                apply_event(root, draft, current)
            with self.assertRaises(ValueError):
                apply_event(root, draft, dict(step=4, changed={"example": SHA(b"wrong")}), next_step)
            self.assertEqual(work.read_bytes(), original)
            events = apply_event(root, draft, current, next_step)
            self.assertEqual(events[0]["next"], 5)
            self.assertEqual(work.read_bytes(), middle)
            self.assertEqual(copied.read_bytes(), last)


if __name__ == "__main__":
    unittest.main()
