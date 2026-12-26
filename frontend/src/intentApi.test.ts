import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeIntent, type IntentInput } from './intentApi'
import { answerQuestion, createProject, deleteProject } from './projectApi'

const input: IntentInput = {
  mode: 'project',
  tool: 'Lovable',
  text: 'Build an expense tracker.',
}

afterEach(() => vi.unstubAllGlobals())

function mockResponse(body: unknown, status = 200) {
  const response = new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('intent workspace API', () => {
  it('submits the original intent', async () => {
    const analysis = { engine: 'rule-based', candidates: [], questions: [] }
    const fetchMock = mockResponse(analysis)
    expect(await analyzeIntent(input)).toEqual(analysis)
    expect(fetchMock).toHaveBeenCalledWith('/api/intent/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  })

  it('shows API error details', async () => {
    mockResponse({ detail: 'Project not found' }, 404)
    await expect(deleteProject('missing')).rejects.toThrow('Project not found')
  })

  it('cleans answers and omits unresolved questions when creating a project', async () => {
    const fetchMock = mockResponse({ id: 'project-1' }, 201)
    await createProject(input, ' Tracker ', { users: ' Just me ', scope: ' ' })
    expect(fetchMock).toHaveBeenCalledWith('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, title: 'Tracker', answers: { users: 'Just me' } }),
    })
  })

  it('records a pending clarification', async () => {
    const fetchMock = mockResponse({ id: 'project-1' })
    await answerQuestion('project-1', 'some/question', ' Answer ')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/projects/project-1/answers/some%2Fquestion',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: 'Answer' }),
      },
    )
  })

  it('handles empty successful delete responses', async () => {
    mockResponse(null, 204)
    expect(await deleteProject('project-1')).toBeUndefined()
  })
})
