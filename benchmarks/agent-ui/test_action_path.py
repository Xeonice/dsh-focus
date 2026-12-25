"""Non-scoring tool history stays independent of the sealed grading code."""
import json
import tempfile
import unittest
from pathlib import Path

from action_path import commands, lookup, summarize


class TestPaths(unittest.TestCase):
    def test_standalone_after_npm(self):
        line = "npm ls @douglas-agent/kijun --depth=0 && npx --no-install kijun preflight ui --layout standalone --json"
        self.assertEqual([lookup(c) for c in commands(line)], [{"layout": "standalone"}])

    def test_targets(self):
        for flags, expected in [
            ("--layout shell", {"layout": "shell"}),
            ("--page home --project", {"page": "home"}),
            ("--content review --frame hosted", {"frame": "hosted", "content": "review"}),
        ]:
            self.assertEqual(lookup(next(commands("kijun preflight ui " + flags))), expected)

    def test_quoted_strings_and_help(self):
        self.assertEqual(list(commands('echo "kijun preflight ui --layout shell"')), [])
        self.assertEqual(list(commands("npx --no-install kijun '")), [])
        self.assertIsNone(lookup(["preflight", "ui", "--layout", "shell", "--help"]))
        self.assertIsNone(lookup(["show", "QueuePage"]))

    def test_filter_non_terminal_and_preserve_exits(self):
        records = [
            {"step": 5, "tool": "run_command", "state": "ACTIVE", "args": {}},
            {"step": 5, "tool": "run_command", "state": "DONE",
             "args": {"CommandLine": "kijun preflight ui --layout queue --json"}},
            {"step": 12, "tool": "write_file", "state": "DONE",
             "args": {"Path": "$PROJECT/src/main.tsx"}, "changed": {"src/main.tsx": "abc"}},
            {"step": 14, "tool": "run_command", "state": "DONE",
             "args": {"CommandLine": "kijun preflight ui --page home"}},
        ]
        summary = dict(operations=3, commands=[(5, "", 1), (14, "", 0)], edits=[(12, "src/main.tsx")], tests=[], seal="abc")
        with tempfile.TemporaryDirectory() as directory:
            draft = Path(directory)
            (draft / "events.ndjson").write_text("\n".join(map(json.dumps, records)))
            data = summarize(draft, summary)
            self.assertEqual(data["beforeWrite"], [{"step": 5, "options": {"layout": "queue"}, "commandExit": 1}])
            self.assertEqual(data["steps"][1]["file"], "src/main.tsx")
            self.assertEqual([item["kind"] for item in data["steps"]], ["plan", "edit", "plan"])


if __name__ == "__main__":
    unittest.main()
