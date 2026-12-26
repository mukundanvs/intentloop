export type Mode = 'project' | 'repair' | 'refine' | 'handoff'
export type Kind = 'goal' | 'requirement' | 'preference' | 'constraint'

export type IntentInput = {
  mode: Mode
  tool: string
  text: string
}

export type Question = {
  id: string
  prompt: string
  hint: string
  options: string[]
}

export type Candidate = {
  text: string
  kind: Kind
}

export type Analysis = {
  engine: 'rule-based'
  candidates: Candidate[]
  questions: Question[]
}

export type AnalysisSession = {
  id: number
  input: IntentInput
  analysis: Analysis
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected request failure.'
}

export async function request<T>(
  path: string,
  method = 'GET',
  payload?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: payload === undefined ? undefined : {
      'Content-Type': 'application/json',
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })

  if (!response.ok) {
    const body: { detail?: unknown } | null =
      await response.json().catch(() => null)
    throw new Error(
      typeof body?.detail === 'string'
        ? body.detail
        : `Request failed (HTTP ${response.status}). Check the API and your input.`,
    )
  }

  if (response.status === 204) return undefined as T
  return await response.json() as T
}

export function analyzeIntent(input: IntentInput): Promise<Analysis> {
  return request('/api/intent/analyze', 'POST', input)
}
