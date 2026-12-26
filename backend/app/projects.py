"""Local project storage and user-controlled intent ledger."""

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field, StringConstraints

from .intent import (
    IntentInput, Kind, RequirementText, ShortText, analyze_intent,
)

Status = Literal["proposed", "confirmed", "excluded"]
Source = Literal["original", "clarification", "manual"]
AnswerText = Annotated[str, StringConstraints(
    strip_whitespace=True, min_length=1, max_length=2000
)]


class ProjectCreate(IntentInput):
    title: ShortText
    answers: dict[str, AnswerText] = Field(default_factory=dict, max_length=10)


class RequirementInput(BaseModel):
    text: RequirementText
    kind: Kind = "requirement"
    status: Status = "proposed"


class Requirement(RequirementInput):
    id: str
    source: Source
    source_text: str


class RecordedAnswer(BaseModel):
    question_id: str
    question: str
    answer: str | None = None


class AnswerInput(BaseModel):
    answer: AnswerText


class ProjectSummary(BaseModel):
    id: str
    title: str
    mode: str
    tool: str
    created_at: str
    updated_at: str
    total_requirements: int
    confirmed_requirements: int


class ProjectDetail(ProjectSummary):
    text: str
    answers: list[RecordedAnswer]
    requirements: list[Requirement]


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def database():
    path = Path(os.environ.get(
        "INTENTLOOP_DB_PATH",
        str(Path(__file__).resolve().parents[1] / "intentloop.sqlite3"),
    ))
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=5.0)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                mode TEXT NOT NULL,
                tool TEXT NOT NULL,
                text TEXT NOT NULL,
                answers_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS requirements (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                text TEXT NOT NULL,
                kind TEXT NOT NULL,
                status TEXT NOT NULL,
                source TEXT NOT NULL,
                source_text TEXT NOT NULL,
                position INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ledger_project
                ON requirements(project_id, position);
        """)
        with connection:
            yield connection
    finally:
        connection.close()


def require_project(db, project_id: str):
    row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return row


def insert_requirement(db, project_id, entry, source, source_text):
    position = db.execute(
        "SELECT COALESCE(MAX(position), -1) + 1 FROM requirements WHERE project_id = ?",
        (project_id,),
    ).fetchone()[0]
    db.execute(
        """INSERT INTO requirements
        (id, project_id, text, kind, status, source, source_text, position)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (str(uuid4()), project_id, entry.text, entry.kind, entry.status,
         source, source_text, position),
    )


def recorded_answers(project) -> list[RecordedAnswer]:
    answers = [RecordedAnswer(**item) for item in json.loads(project["answers_json"])]
    existing = {answer.question_id for answer in answers}
    # Backfill unanswered questions in any early Phase 2 workspace.
    intent = IntentInput(mode=project["mode"], tool=project["tool"], text=project["text"])
    for question in analyze_intent(intent).questions:
        if question.id not in existing:
            answers.append(RecordedAnswer(question_id=question.id, question=question.prompt))
    return answers


def store_clarification(db, project_id: str, answer: RecordedAnswer):
    if answer.answer is None:
        return
    kind = "preference" if answer.question_id == "design" else (
        "constraint" if answer.question_id in ("constraints", "preserve")
        else "requirement"
    )
    entry = RequirementInput(text=f"{answer.question} {answer.answer}", kind=kind)
    insert_requirement(db, project_id, entry, "clarification", answer.answer)


def project_detail(db, project_id: str) -> ProjectDetail:
    project = require_project(db, project_id)
    rows = db.execute(
        """SELECT id, text, kind, status, source, source_text
        FROM requirements WHERE project_id = ? ORDER BY position""",
        (project_id,),
    ).fetchall()
    requirements = [Requirement(**dict(row)) for row in rows]
    return ProjectDetail(
        id=project["id"],
        title=project["title"],
        mode=project["mode"],
        tool=project["tool"],
        created_at=project["created_at"],
        updated_at=project["updated_at"],
        text=project["text"],
        answers=recorded_answers(project),
        requirements=requirements,
        total_requirements=len(requirements),
        confirmed_requirements=sum(r.status == "confirmed" for r in requirements),
    )


def touch(db, project_id):
    db.execute("UPDATE projects SET updated_at = ? WHERE id = ?",
               (timestamp(), project_id))


router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.post("", response_model=ProjectDetail, status_code=201)
def create_project(payload: ProjectCreate) -> ProjectDetail:
    analysis = analyze_intent(payload)
    questions = {q.id: q for q in analysis.questions}
    if any(key not in questions for key in payload.answers):
        raise HTTPException(status_code=422, detail="Unknown clarification question")

    recorded = [
        RecordedAnswer(question_id=q.id, question=q.prompt, answer=payload.answers.get(q.id))
        for q in analysis.questions
    ]
    project_id = str(uuid4())
    now = timestamp()
    with database() as db:
        db.execute(
            """INSERT INTO projects
            (id, title, mode, tool, text, answers_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (project_id, payload.title, payload.mode, payload.tool, payload.text,
             json.dumps([a.model_dump() for a in recorded]), now, now),
        )
        for candidate in analysis.candidates:
            entry = RequirementInput(text=candidate.text, kind=candidate.kind)
            insert_requirement(db, project_id, entry, "original", candidate.text)
        # Answers retain their question context. They remain unconfirmed
        # until the user explicitly approves or edits the resulting entry.
        for answer in recorded:
            store_clarification(db, project_id, answer)
        return project_detail(db, project_id)


@router.get("", response_model=list[ProjectSummary])
def list_projects() -> list[ProjectSummary]:
    with database() as db:
        rows = db.execute("""
            SELECT p.id, p.title, p.mode, p.tool, p.created_at, p.updated_at,
                   COUNT(r.id) AS total_requirements,
                   COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END)
                       AS confirmed_requirements
            FROM projects p LEFT JOIN requirements r ON r.project_id = p.id
            GROUP BY p.id ORDER BY p.updated_at DESC, p.id
        """).fetchall()
        return [ProjectSummary(**dict(row)) for row in rows]


@router.get("/{project_id}", response_model=ProjectDetail)
def get_project(project_id: str) -> ProjectDetail:
    with database() as db:
        return project_detail(db, project_id)


@router.post("/{project_id}/requirements", response_model=ProjectDetail,
             status_code=201)
def add_requirement(project_id: str, payload: RequirementInput) -> ProjectDetail:
    with database() as db:
        require_project(db, project_id)
        insert_requirement(db, project_id, payload, "manual", payload.text)
        touch(db, project_id)
        return project_detail(db, project_id)


@router.put("/{project_id}/requirements/{requirement_id}",
            response_model=ProjectDetail)
def update_requirement(project_id: str, requirement_id: str,
                       payload: RequirementInput) -> ProjectDetail:
    with database() as db:
        require_project(db, project_id)
        result = db.execute(
            """UPDATE requirements SET text = ?, kind = ?, status = ?
            WHERE project_id = ? AND id = ?""",
            (payload.text, payload.kind, payload.status, project_id, requirement_id),
        )
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Requirement not found")
        touch(db, project_id)
        return project_detail(db, project_id)


@router.put("/{project_id}/answers/{question_id}", response_model=ProjectDetail)
def answer_pending_question(project_id: str, question_id: str,
                            payload: AnswerInput) -> ProjectDetail:
    with database() as db:
        # Serialize two simultaneous attempts to resolve the same question.
        db.execute("BEGIN IMMEDIATE")
        project = require_project(db, project_id)
        answers = recorded_answers(project)
        answer = next((item for item in answers if item.question_id == question_id), None)
        if answer is None:
            raise HTTPException(status_code=404, detail="Clarification question not found")
        if answer.answer is not None:
            raise HTTPException(status_code=409, detail="This question is already answered. Edit the ledger entry instead.")
        answer.answer = payload.answer
        db.execute(
            "UPDATE projects SET answers_json = ? WHERE id = ?",
            (json.dumps([item.model_dump() for item in answers]), project_id),
        )
        store_clarification(db, project_id, answer)
        touch(db, project_id)
        return project_detail(db, project_id)


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str) -> Response:
    with database() as db:
        result = db.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Project not found")
    return Response(status_code=204)
