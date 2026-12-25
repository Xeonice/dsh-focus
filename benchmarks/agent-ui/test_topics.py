"""No-provider tests for independent, separately scored single-page topics."""
from pathlib import Path
import subprocess
import tempfile
import unittest

from grade_topic import grade
import run
from topic import starter


class AdditionalTopics(unittest.TestCase):
    def test_frozen_inputs_and_weights(self):
        base = run.plan(run.HERE)
        for name in ("query", "review"):
            folder = run.HERE / "topics" / name
            t = run.load(folder / "topic.json")
            p = {**base, **t}
            self.assertEqual(sum(v[0] for v in p["scoring"].values()), 100)
            self.assertEqual(p["id"], name + "-01")
            self.assertIn(p["story"], (folder / "brief.md").read_text())
            self.assertIn(p["title"], (folder / "brief.md").read_text())
            for key in ("model", "cli", "effort", "rounds", "replicas", "weights"):
                self.assertEqual(p[key], base[key])
            self.assertTrue((folder / "service.ts").read_text().startswith("import rows"))
            rows = run.load(folder / "deployments.json")
            self.assertEqual(len({r["id"] for r in rows}), 12 if name == "query" else 2)

    def test_simulated_services_compile_before_any_participant_edits(self):
        # Passing a control page through esbuild does not check the service's TypeScript.
        for name in ("query", "review"):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                config = root / "tsconfig.json"
                run.dump(config, {
                    "compilerOptions": {
                        "target": "ES2022",
                        "module": "ESNext",
                        "moduleResolution": "Bundler",
                        "resolveJsonModule": True,
                        "strict": True,
                        "noEmit": True,
                        "types": [],
                    },
                    "files": [str(run.HERE / "topics" / name / "service.ts")],
                })
                result = subprocess.run(
                    [str(run.REPO / "node_modules/.bin/tsc"), "--project", str(config)],
                    cwd=root, text=True, capture_output=True, timeout=60,
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_review_names_the_initial_field_used_in_the_frozen_measurement(self):
        folder = run.HERE / "topics" / "review"
        first = run.load(folder / "deployments.json")[0]
        self.assertNotEqual(first["original"]["name"], first["proposed"]["name"])
        self.assertIn("original.name", (folder / "brief.md").read_text())
        self.assertEqual(run.load(folder / "topic.json")["revision"], 2)

    def test_missing_build_and_incomplete_states_never_score(self):
        for name in ("query", "review"):
            p = run.load(run.HERE / "topics" / name / "topic.json")
            failed = {k: 1 for k in ("preflight", "build:storybook", "typecheck", "build", "check:focus")}
            self.assertEqual(grade(p, failed, {"verified": False}, {})["points"], 0)
            good = {k: 0 for k in failed}
            observations = {
                "checks": {f"I{i}": {"ok": True} for i in range(1, 9)},
                "story": {"ok": True},
                "views": [
                    {"frame": {"ok": True}, "ok": True, "colors": [], "a11y": {"issues": []}}
                    for _ in range(len(p["viewports"]) * len(p["themes"]))
                ],
            }
            own = {"verified": True}
            self.assertEqual(grade(p, good, own, observations)["points"], 100)
            observations["checks"]["I1"]["ok"] = False
            self.assertEqual(grade(p, good, own, observations)["points"], 92)
            observations["views"].pop()
            self.assertEqual(grade(p, good, own, observations)["points"], 72)
            self.assertEqual(grade(p, good, {"verified": False}, observations)["points"], 68)

    def test_invalid_baseline_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "seed").mkdir()
            run.dump(root / "freeze.json", {"seed": "wrong"})
            with self.assertRaises(AssertionError):
                starter(root, root / "bad.zip")


if __name__ == "__main__":
    unittest.main()
