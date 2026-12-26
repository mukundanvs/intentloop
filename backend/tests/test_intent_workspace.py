import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app.main import app


class IntentWorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.env = patch.dict(os.environ, {
            "INTENTLOOP_DB_PATH": os.path.join(self.directory.name, "test.sqlite3")
        })
        self.env.start()
        self.addCleanup(self.env.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.input = {
            "mode": "project",
            "tool": "Lovable",
            "text": "Build an expense tracker website. Use a dark theme. Avoid accounts.",
        }

    def create(self, **overrides):
        response = self.client.post("/api/projects", json={
            **self.input, "title": "Expense tracker", **overrides,
        })
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def test_adaptive_questions_and_source_text(self):
        response = self.client.post("/api/intent/analyze", json=self.input)
        self.assertEqual(response.status_code, 200)
        analysis = response.json()
        self.assertEqual(analysis["engine"], "rule-based")
        self.assertEqual([item["kind"] for item in analysis["candidates"]],
                         ["goal", "preference", "constraint"])
        self.assertEqual(analysis["candidates"][2]["text"], "Avoid accounts.")
        ids = {q["id"] for q in analysis["questions"]}
        self.assertTrue({"data", "design", "access", "constraints"} <= ids)
        simple = self.client.post("/api/intent/analyze", json={
            **self.input, "text": "Create a simple command line calculator.",
        }).json()
        self.assertNotIn("data", {q["id"] for q in simple["questions"]})
        for mode, expected in [
            ("repair", "observed"), ("refine", "output"), ("handoff", "progress"),
        ]:
            result = self.client.post("/api/intent/analyze", json={
                **self.input, "mode": mode,
            }).json()
            self.assertIn(expected, {q["id"] for q in result["questions"]})

    def test_invalid_input(self):
        for changes in [{"mode": "unknown"}, {"text": "short"}, {"tool": " "}]:
            result = self.client.post("/api/intent/analyze", json={
                **self.input, **changes,
            })
            self.assertEqual(result.status_code, 422)
        result = self.client.post("/api/projects", json={
            **self.input, "title": "Project", "answers": {"invented": "yes"},
        })
        self.assertEqual(result.status_code, 422)

    def test_project_persists_and_requirements_are_proposals(self):
        project = self.create(answers={"users": "Just me"})
        self.assertEqual(project["text"], self.input["text"])
        self.assertTrue(all(r["status"] == "proposed" for r in project["requirements"]))
        self.assertTrue(any(r["source_text"] == "Just me"
                            for r in project["requirements"]))
        with TestClient(app) as reopened:
            saved = reopened.get("/api/projects/" + project["id"]).json()
            self.assertEqual(saved, project)
            self.assertIn(project["id"], [p["id"] for p in reopened.get("/api/projects").json()])

    def test_pending_answer_can_be_recorded_once(self):
        project = self.create()
        path = "/api/projects/" + project["id"] + "/answers/users"
        self.assertTrue(any(q["answer"] is None for q in project["answers"]))
        resolved = self.client.put(path, json={"answer": "Just me"})
        self.assertEqual(resolved.status_code, 200, resolved.text)
        saved = resolved.json()
        self.assertEqual(len(saved["requirements"]), len(project["requirements"]) + 1)
        self.assertEqual(saved["requirements"][-1]["source"], "clarification")
        self.assertEqual(saved["requirements"][-1]["status"], "proposed")
        self.assertEqual(next(q["answer"] for q in saved["answers"]
                              if q["question_id"] == "users"), "Just me")
        self.assertEqual(self.client.put(path, json={"answer": "Others"}).status_code, 409)
        self.assertEqual(self.client.get("/api/projects/" + project["id"]).json(), saved)

    def test_review_add_exclude_delete_and_project_isolation(self):
        project = self.create()
        other = self.create(title="Another project")
        path = "/api/projects/" + project["id"]
        requirement = project["requirements"][0]
        entry = {"text": "Build a private expense tracker.",
                 "kind": "goal", "status": "confirmed"}
        update = self.client.put(path + "/requirements/" + requirement["id"], json=entry)
        self.assertEqual(update.status_code, 200)
        reviewed = update.json()
        self.assertEqual(reviewed["confirmed_requirements"], 1)
        self.assertEqual(reviewed["requirements"][0]["source_text"], requirement["source_text"])
        self.assertEqual(self.client.put(
            "/api/projects/" + other["id"] + "/requirements/" + requirement["id"],
            json=entry,
        ).status_code, 404)
        excluded = self.client.put(path + "/requirements/" + requirement["id"],
                                  json={**entry, "status": "excluded"})
        self.assertEqual(excluded.json()["confirmed_requirements"], 0)
        added = self.client.post(path + "/requirements", json={
            "text": "Export records", "kind": "requirement", "status": "proposed",
        })
        self.assertEqual(added.status_code, 201)
        self.assertEqual(added.json()["requirements"][-1]["source"], "manual")
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.get("/api/projects/" + other["id"]).status_code, 200)
