"""Deterministic intent discovery. All extracted requirements are proposals."""

import re
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, StringConstraints

Mode = Literal["project", "repair", "refine", "handoff"]
Kind = Literal["goal", "requirement", "preference", "constraint"]
IntentText = Annotated[str, StringConstraints(
    strip_whitespace=True, min_length=10, max_length=12000
)]
ShortText = Annotated[str, StringConstraints(
    strip_whitespace=True, min_length=1, max_length=120
)]
RequirementText = Annotated[str, StringConstraints(
    strip_whitespace=True, min_length=1, max_length=12000
)]


class IntentInput(BaseModel):
    mode: Mode
    tool: ShortText
    text: IntentText


class Question(BaseModel):
    id: str
    prompt: str
    hint: str
    options: list[str] = Field(default_factory=list)


class Candidate(BaseModel):
    text: RequirementText
    kind: Kind


class IntentAnalysis(BaseModel):
    engine: Literal["rule-based"] = "rule-based"
    candidates: list[Candidate]
    questions: list[Question]


def question(
    key: str, prompt: str, hint: str, *options: str
) -> Question:
    return Question(id=key, prompt=prompt, hint=hint, options=list(options))


def has_any(text: str, words: tuple[str, ...]) -> bool:
    return any(re.search(r"\b" + re.escape(word) + r"\b", text, re.I)
               for word in words)


def project_questions(text: str) -> list[Question]:
    questions = [
        question("users", "Who is the main user?",
                 "Describe the audience in ordinary language.",
                 "Just me", "A small team", "Public users"),
        question("scope", "What must the first working version do?",
                 "Name the features that matter most. Leave the rest for later."),
    ]
    if has_any(text, ("track", "tracker", "tracking", "record", "records",
                      "save", "storage", "database", "history", "expenses",
                      "expense", "notes", "tasks", "inventory")):
        questions.append(question(
            "data", "What data needs to remain after refreshing the page?",
            "Decide whether records are local, shared, or only temporary.",
            "Store data in this browser", "Store data in a shared database",
            "No permanent storage",
        ))
    if has_any(text, ("login", "sign in", "account", "accounts", "auth",
                      "authentication", "signup")):
        questions.append(question(
            "access", "How should access and sign-in behave?",
            "Clarify the login flow, roles and any stated restrictions.",
            "No account needed", "Email and password", "Decide later",
        ))
    if has_any(text, ("website", "web", "app", "dashboard", "ui",
                      "design", "interface", "page")):
        questions.append(question(
            "design", "What should the interface feel like?",
            "Clarify a visual preference and accessibility needs.",
            "Minimal and clean", "Dark theme", "Light theme",
        ))
    questions.append(question(
        "constraints", "What should the AI avoid changing or adding?",
        "List non-goals, dependencies to avoid, or decisions that are not final.",
    ))
    return questions


def questions_for(intent: IntentInput) -> list[Question]:
    if intent.mode == "project":
        return project_questions(intent.text)
    if intent.mode == "repair":
        return [
            question("observed", "What happens now?",
                     "Describe the exact failure and include a safe error message if available."),
            question("expected", "What should happen instead?",
                     "Describe a result you could actually check."),
            question("preserve", "What is already working and must stay unchanged?",
                     "Mention the design, behavior or files to protect."),
            question("evidence", "What have you already tried?",
                     "Share relevant observations, not passwords or API keys."),
        ]
    if intent.mode == "refine":
        return [
            question("output", "What should the final answer or artifact contain?",
                     "Describe the desired format and level of detail."),
            question("context", "What background information matters?",
                     "Add the context the AI cannot infer from the prompt."),
            question("constraints", "What must the AI avoid?",
                     "List limits, non-goals and things to preserve."),
        ]
    return [
        question("progress", "What is finished and working?",
                 "Record only progress you know is complete."),
        question("decisions", "Which project decisions must carry over?",
                 "Include the stack, constraints and approved requirements."),
        question("blockers", "What remains unresolved?",
                 "List known issues or missing information."),
        question("next", "What should the next AI tool do first?",
                 "Define the next small task."),
    ]


def extract_candidates(text: str) -> list[Candidate]:
    # Preserve the user's actual wording. Do not invent or confirm facts.
    parts = [
        part.strip()
        for part in re.split(r"[\r\n]+|(?<=[.!?])\s+", text)
        if part.strip()
    ]
    candidates = []
    for index, part in enumerate(parts[:8]):
        if re.search(r"\b(do not|must not|never|avoid|without|no need)\b", part, re.I):
            kind = "constraint"
        elif re.search(r"\b(prefer|style|look|theme|aesthetic)\b", part, re.I):
            kind = "preference"
        elif index == 0:
            kind = "goal"
        else:
            kind = "requirement"
        candidates.append(Candidate(text=part, kind=kind))
    return candidates


def analyze_intent(intent: IntentInput) -> IntentAnalysis:
    return IntentAnalysis(
        candidates=extract_candidates(intent.text),
        questions=questions_for(intent),
    )


router = APIRouter(prefix="/api/intent", tags=["intent"])


@router.post("/analyze", response_model=IntentAnalysis)
def analyze_endpoint(intent: IntentInput) -> IntentAnalysis:
    return analyze_intent(intent)
