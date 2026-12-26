import { useState } from 'react'
import ApiStatus from './ApiStatus'
import IntentAnalysis from './IntentAnalysis'
import ProjectLibrary from './ProjectLibrary'
import ProjectLedger from './ProjectLedger'
import type { Project } from './projectApi'
import { analyzeIntent, errorMessage } from './intentApi'
import type { AnalysisSession } from './intentApi'
import './App.css'

const modes = [
  {
    id: 'project',
    icon: '+',
    title: 'Start a project',
    description: 'Turn an idea into a structured plan.',
    placeholder: 'Describe the application you want to build...',
  },
  {
    id: 'repair',
    icon: '↻',
    title: 'Fix a problem',
    description: 'Recover from an unexpected AI result.',
    placeholder: 'What went wrong, and what did you expect?',
  },
  {
    id: 'refine',
    icon: '✦',
    title: 'Refine a prompt',
    description: 'Make your instructions clearer.',
    placeholder: 'Paste the prompt you want to improve...',
  },
  {
    id: 'handoff',
    icon: '↗',
    title: 'Switch AI tools',
    description: 'Prepare context for another platform.',
    placeholder: 'Describe your existing project and current progress...',
  },
] as const

type Mode = (typeof modes)[number]['id']

type Draft = {
  mode: Mode
  tool: string
  text: string
}

function App() {
  const [mode, setMode] = useState<Mode>('project')
  const [tool, setTool] = useState('Lovable')
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)

  const [project, setProject] = useState<Project | null>(null)
  const [revision, setRevision] = useState(0)

  function workspaceCreated(data: Project) {
    setProject(data)
    setRevision(value => value + 1)
    setSession(null)
  }

  function workspaceChanged(data: Project) {
    setProject(previous => previous?.id === data.id ? data : previous)
    setRevision(value => value + 1)
  }

  function workspaceDeleted(id: string) {
    setProject(previous => previous?.id === id ? null : previous)
    setRevision(value => value + 1)
  }

  const [session, setSession] = useState<AnalysisSession | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState('')

  async function runAnalysis() {
    const input = { mode, tool, text: text.trim() }
    if (input.text.length < 10 || analyzing) return
    if (session && !window.confirm('Replace this analysis and any unsaved clarification answers?')) return
    setAnalyzing(true)
    setAnalysisError('')
    try {
      const analysis = await analyzeIntent(input)
      setSession(previous => ({ id: (previous?.id ?? 0) + 1, input, analysis }))
    } catch (error) {
      setAnalysisError(errorMessage(error))
    } finally {
      setAnalyzing(false)
    }
  }

  const selectedMode = modes.find(item => item.id === mode)!

  function saveDraft() {
    if (!text.trim()) return
    setDraft({ mode, tool, text: text.trim() })
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">↻</span>
          IntentLoop
        </a>
        <ApiStatus />
      </header>

      <main className="workspace">
        <section className="hero">
          <h1>From intention<br />to outcome.</h1>
          <p>What do you want to achieve with AI?</p>
        </section>

        <section className="mode-grid" aria-label="Task type">
          {modes.map(item => (
            <button
              type="button"
              className={`mode-card ${mode === item.id ? 'selected' : ''}`}
              key={item.id}
              aria-pressed={mode === item.id}
              onClick={() => setMode(item.id)}
            >
              <span className="mode-icon" aria-hidden="true">
                {item.icon}
              </span>
              <strong>{item.title}</strong>
              <span>{item.description}</span>
            </button>
          ))}
        </section>

        <section className="composer">
          <div className="composer-heading">
            <h2>{selectedMode.title}</h2>
            <div className="tool-picker">
              <label htmlFor="target-tool">Target tool</label>
              <select
                id="target-tool"
                value={tool}
                onChange={event => setTool(event.target.value)}
              >
                {[
                  'Lovable',
                  'Antigravity',
                  'Cursor',
                  'Bolt',
                  'ChatGPT',
                  'Claude',
                  'Gemini',
                  'Other',
                ].map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="sr-only" htmlFor="intent">
            Describe your intention
          </label>
          <textarea
            id="intent"
            value={text}
            onChange={event => setText(event.target.value)}
            placeholder={selectedMode.placeholder}
            rows={5}
            maxLength={12000}
          />

          <div className="composer-footer">
            <span className="muted">{text.length} characters</span>
            <div className="action-row">
              <button
                type="button"
                className="secondary-button"
                disabled={!text.trim()}
                onClick={saveDraft}
              >
                Save draft
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={text.trim().length < 10 || analyzing}
                onClick={runAnalysis}
              >
                {analyzing ? 'Analyzing...' : 'Analyze intention'}
              </button>
            </div>
          </div>

          <p className="muted note">
            Enter at least 10 characters to analyze. Analysis runs locally using rules. Do not enter passwords, API keys, or confidential information.
          </p>
          {analysisError && <p role="alert" className="error-message">{analysisError}</p>}
        </section>

        {session && <IntentAnalysis key={session.id} session={session} onCreated={workspaceCreated} />}

        <ProjectLibrary revision={revision} activeId={project?.id} onSelect={setProject} />
        {project && (
          <ProjectLedger key={project.id} project={project}
            onChange={workspaceChanged} onDelete={workspaceDeleted} />
        )}

        {draft && (
          <section className="saved-draft" aria-live="polite">
            <div className="draft-heading">
              <h2>Saved draft</h2>
              <button
                className="text-button"
                onClick={() => setDraft(null)}
              >
                Remove
              </button>
            </div>
            <p className="muted">
              {modes.find(item => item.id === draft.mode)?.title}
              {' · '}{draft.tool}
            </p>
            <p className="draft-text">{draft.text}</p>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
