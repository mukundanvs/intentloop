import { useState } from 'react'
import { errorMessage } from './intentApi'
import type { Kind } from './intentApi'
import { addRequirement, deleteProject, updateRequirement } from './projectApi'
import type { Project, Requirement, RequirementInput, Status } from './projectApi'

const kinds: Kind[] = ['goal', 'requirement', 'preference', 'constraint']
const statuses: Status[] = ['proposed', 'confirmed', 'excluded']
const sourceLabels = {
  original: 'Original intention',
  clarification: 'Clarification answer',
  manual: 'Added manually',
}
const emptyEntry: RequirementInput = {
  text: '',
  kind: 'requirement',
  status: 'proposed',
}

type Props = {
  project: Project
  onChange: (project: Project) => void
  onDelete: (id: string) => void
}

export default function ProjectLedger({ project, onChange, onDelete }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  const [entry, setEntry] = useState<RequirementInput>(emptyEntry)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function edit(requirement: Requirement) {
    setEntry({ text: requirement.text, kind: requirement.kind, status: requirement.status })
    setEditing(requirement.id)
    setError('')
  }

  async function save() {
    if (!entry.text.trim() || busy || !editing) return
    setBusy(true)
    setError('')
    try {
      const data = { ...entry, text: entry.text.trim() }
      const next = editing === 'new'
        ? await addRequirement(project.id, data)
        : await updateRequirement(project.id, editing, data)
      onChange(next)
      setEditing(null)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function changeStatus(requirement: Requirement, status: Status) {
    setBusy(true)
    setError('')
    try {
      onChange(await updateRequirement(project.id, requirement.id, {
        text: requirement.text, kind: requirement.kind, status,
      }))
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function removeProject() {
    if (!window.confirm(`Delete the workspace "${project.title}" and its saved requirements?`)) return
    setBusy(true)
    setError('')
    try {
      await deleteProject(project.id)
      onDelete(project.id)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="analysis-panel" aria-labelledby="ledger-heading">
      <div className="section-heading">
        <h2 id="ledger-heading">Intent Ledger</h2>
        <span className="subtle-tag">{project.tool}</span>
      </div>
      <h3 className="project-title">{project.title}</h3>
      <p className="muted">Confirmed means you approve the intention, not that it has been implemented.</p>
      <div className="ledger-summary">
        {statuses.map(status => (
          <div key={status}>
            <strong>{project.requirements.filter(r => r.status === status).length}</strong>
            <span>{status}</span>
          </div>
        ))}
      </div>

      <details className="source-details">
        <summary>Original intention and clarification answers</summary>
        <p className="draft-text">{project.text}</p>
        {project.answers.map(answer => (
          <div key={answer.question_id}>
            <strong>{answer.question}</strong>
            <p className="draft-text">{answer.answer}</p>
          </div>
        ))}
      </details>

      {error && <p className="error-message" role="alert">{error}</p>}

      <div className="ledger-list">
        {project.requirements.map(requirement => (
          <article key={requirement.id} className="ledger-item">
            <div className="section-heading">
              <span className="subtle-tag">{requirement.kind}</span>
              <span className={`requirement-status ${requirement.status}`}>{requirement.status}</span>
            </div>
            <p className="draft-text">{requirement.text}</p>
            <details className="source-details compact">
              <summary>{sourceLabels[requirement.source]}</summary>
              <p className="draft-text">{requirement.source_text}</p>
            </details>
            <div className="action-row ledger-actions">
              <button type="button" className="secondary-button"
                disabled={busy || editing !== null || requirement.status === 'confirmed'}
                onClick={() => changeStatus(requirement, 'confirmed')}>
                Confirm
              </button>
              <button type="button" className="secondary-button"
                disabled={busy || editing !== null || requirement.status === 'excluded'}
                onClick={() => changeStatus(requirement, 'excluded')}>
                Exclude
              </button>
              <button type="button" className="text-button" disabled={busy || editing !== null}
                onClick={() => edit(requirement)}>Edit</button>
            </div>
          </article>
        ))}
      </div>

      {editing !== null ? (
        <form className="ledger-editor" onSubmit={event => {
          event.preventDefault()
          void save()
        }}>
          <h3>{editing === 'new' ? 'Add a requirement' : 'Edit requirement'}</h3>
          <label htmlFor="requirement-text">Requirement text</label>
          <textarea id="requirement-text" rows={3} value={entry.text}
            required maxLength={12000}
            onChange={event => setEntry(previous => ({ ...previous, text: event.target.value }))}/>
          <div className="editor-selects">
            <label>Type
              <select value={entry.kind} onChange={event => setEntry(previous => ({
                ...previous, kind: event.target.value as Kind,
              }))}>
                {kinds.map(kind => <option key={kind}>{kind}</option>)}
              </select>
            </label>
            <label>Status
              <select value={entry.status} onChange={event => setEntry(previous => ({
                ...previous, status: event.target.value as Status,
              }))}>
                {statuses.map(status => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>
          <div className="action-row">
            <button type="submit" className="primary-button" disabled={!entry.text.trim() || busy}>
              {busy ? 'Saving...' : 'Save requirement'}
            </button>
            <button type="button" className="secondary-button" disabled={busy}
              onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" className="primary-button" disabled={busy}
          onClick={() => {
            setEntry(emptyEntry)
            setEditing('new')
            setError('')
          }}>+ Add requirement</button>
      )}

      <div className="ledger-footer">
        <button type="button" className="text-button danger-text"
          disabled={busy || editing !== null} onClick={removeProject}>Delete workspace</button>
      </div>
    </section>
  )
}
