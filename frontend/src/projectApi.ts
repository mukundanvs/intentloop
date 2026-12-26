import { request } from './intentApi'
import type { IntentInput, Kind } from './intentApi'

export type Status = 'proposed' | 'confirmed' | 'excluded'
export type Source = 'original' | 'clarification' | 'manual'

export type RequirementInput = {
  text: string
  kind: Kind
  status: Status
}

export type Requirement = RequirementInput & {
  id: string
  source: Source
  source_text: string
}

export type ProjectSummary = {
  id: string
  title: string
  mode: string
  tool: string
  created_at: string
  updated_at: string
  total_requirements: number
  confirmed_requirements: number
}

export type Project = ProjectSummary & {
  text: string
  answers: { question_id: string; question: string; answer: string | null }[]
  requirements: Requirement[]
}

export function createProject(
  input: IntentInput, title: string, answers: Record<string, string>,
): Promise<Project> {
  const cleaned = Object.fromEntries(
    Object.entries(answers)
      .filter(([, value]) => value.trim())
      .map(([key, value]) => [key, value.trim()]),
  )
  return request('/api/projects', 'POST', {
    ...input, title: title.trim(), answers: cleaned,
  })
}

export function listProjects(): Promise<ProjectSummary[]> {
  return request('/api/projects')
}

export function getProject(id: string): Promise<Project> {
  return request(`/api/projects/${encodeURIComponent(id)}`)
}

export function addRequirement(
  id: string, entry: RequirementInput,
): Promise<Project> {
  return request(`/api/projects/${encodeURIComponent(id)}/requirements`, 'POST', entry)
}

export function updateRequirement(
  projectId: string, requirementId: string, entry: RequirementInput,
): Promise<Project> {
  const path = `/api/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(requirementId)}`
  return request(path, 'PUT', entry)
}

export function deleteProject(id: string): Promise<void> {
  return request(`/api/projects/${encodeURIComponent(id)}`, 'DELETE')
}

export function answerQuestion(
  projectId: string, questionId: string, answer: string,
): Promise<Project> {
  const path = `/api/projects/${encodeURIComponent(projectId)}/answers/${encodeURIComponent(questionId)}`
  return request(path, 'PUT', { answer: answer.trim() })
}
