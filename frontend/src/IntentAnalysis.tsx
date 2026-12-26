import { useState } from 'react'
import { errorMessage } from './intentApi'
import type { AnalysisSession } from './intentApi'
import { createProject } from './projectApi'
import type { Project } from './projectApi'

type Props = {
  session: AnalysisSession
  onCreated: (project: Project) => void
}

export default function IntentAnalysis({ session, onCreated }: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function saveWorkspace() {
    if (!title.trim() || saving) return
    setSaving(true)
    setError('')
    try {
      onCreated(await createProject(session.input, title, answers))
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const answered = Object.values(answers).filter(value => value.trim()).length

  function answer(id: string, value: string) {
    setAnswers(previous => ({ ...previous, [id]: value }))
  }

  return (
    <section className="analysis-panel" aria-labelledby="analysis-heading">
      <div className="section-heading">
        <h2 id="analysis-heading">Review your intention</h2>
        <span className="subtle-tag">Rules-based preview</span>
      </div>
      <p className="muted">Target: {session.input.tool}. These are proposals, not confirmed decisions.</p>

      <section className="analysis-section">
        <h3>What we picked up</h3>
        <div className="candidate-list">
          {session.analysis.candidates.map((candidate, index) => (
            <div className="candidate" key={index}>
              <span className="subtle-tag">{candidate.kind}</span>
              <p>{candidate.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="analysis-section">
        <div className="section-heading">
          <h3>Clarify the details</h3>
          <span className="muted">{answered} of {session.analysis.questions.length} answered</span>
        </div>
        <p className="muted">Answer what you know. Leave uncertain decisions blank.</p>
        {session.analysis.questions.map(q => (
          <div className="question-card" key={q.id}>
            <label htmlFor={`answer-${q.id}`}>{q.prompt}</label>
            <p className="muted">{q.hint}</p>
            {q.options.length > 0 && (
              <div className="option-row">
                {q.options.map(option => (
                  <button
                    type="button"
                    className="option-button"
                    aria-pressed={answers[q.id] === option}
                    key={option}
                    onClick={() => answer(q.id, option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
            <textarea
              id={`answer-${q.id}`}
              rows={2}
              maxLength={2000}
              placeholder="Add your answer..."
              value={answers[q.id] ?? ''}
              onChange={event => answer(q.id, event.target.value)}
            />
          </div>
        ))}
      </section>

      <form className="workspace-save" onSubmit={event => {
        event.preventDefault()
        void saveWorkspace()
      }}>
        <label htmlFor="workspace-title">Workspace name</label>
        <input id="workspace-title" value={title} maxLength={120} required
          placeholder="e.g. Expense Tracker"
          onChange={event => setTitle(event.target.value)}/>
        <p className="muted">Unanswered decisions stay unresolved. Proposed entries require review.</p>
        {error && <p role="alert" className="error-message">{error}</p>}
        <button type="submit" className="primary-button" disabled={saving || !title.trim()}>
          {saving ? 'Saving...' : 'Create workspace'}
        </button>
      </form>
    </section>
  )
}
