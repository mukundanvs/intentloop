import { useState } from 'react'
import type { AnalysisSession } from './intentApi'

export default function IntentAnalysis({ session }: { session: AnalysisSession }) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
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
    </section>
  )
}
