# IntentLoop

An intent and outcome workspace for beginner vibe coders.

IntentLoop helps users clarify their intentions, preserve decisions, and build
structured instructions for AI tools. The long-term goal is to help users verify
outcomes and recover from unsuccessful results, not just rewrite prompts.

## Core Principles

- Preserve user-approved requirements.
- Detect ambiguity before execution.
- Verify results rather than merely scoring prompts.
- Generate targeted repairs instead of unnecessary rewrites.
- Maintain portable project context across AI tools.

## Development Status

Phase 2: Intent discovery and persistent project workspaces.

- [x] Four task modes: start a project, fix a problem, refine a prompt, switch AI tools.
- [x] Rule-based intent discovery and mode-specific clarification questions.
- [x] Local SQLite workspaces and an editable Intent Ledger.
- [x] Preserve unanswered questions and resolve them later.
- [ ] Model-backed intent discovery.
- [ ] Platform-specific prompt compiler.
- [ ] Outcome verification and intent drift detection.
- [ ] Minimum-change repair.
- [ ] Portable project context.

The current analysis engine uses deterministic rules and keyword matching. It
does not call an AI model, judge whether code works, or generate optimized
prompts. Extracted requirements and answers are proposals until explicitly
confirmed. Confirming a requirement means approving the intended behavior,
not verifying that it has been implemented.

## Local Development (Windows PowerShell)

Use Python 3.12+ and a supported Node.js version (the CI configuration uses
Node.js 24). Run commands from the repository root.

### Backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

Open a second terminal at the repository root.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:5173. The frontend proxies /api requests to the backend
on port 8000. API documentation is available at http://127.0.0.1:8000/docs.

### Try the workflow

1. Select Start a project, choose a target tool, and describe an idea.
2. Analyze intention. Review the proposed requirements and answer some of the questions.
3. Name and create a workspace. Unanswered questions remain available later.
4. Confirm, edit, exclude or add ledger entries.
5. Refresh and reopen the workspace. Resolve a pending question and review the resulting proposal.

### Tests

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests
cd frontend
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

## How It Works

- React + TypeScript + Vite: dark workspace, clarification composer and ledger.
- FastAPI: health, intent analysis, project and requirement endpoints.
- SQLite: local project and requirement persistence.
- Pytest and Vitest: API behavior and regression tests.
- GitHub Actions: tests, lint and build on pull requests and main.

## Data and Limitations

The default database is backend/intentloop.sqlite3 (ignored by Git).
Set INTENTLOOP_DB_PATH to use another file. No model API key is required.
Deleting a workspace deletes its local requirements as well.

The database stores user-entered text and answers in plain text. This is a
single-user local prototype with no authentication or per-user authorization.
Do not paste credentials or secret keys. Do not expose this API to the public
internet with real project data until appropriate access controls are implemented.
