import { useState } from 'react'
import ApiStatus from './ApiStatus'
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
            rows={6}
          />

          <div className="composer-footer">
            <span className="muted">{text.length} characters</span>
            <button
              type="button"
              className="primary-button"
              disabled={!text.trim()}
              onClick={saveDraft}
            >
              Save draft
            </button>
          </div>

          <p className="muted note">
            Drafts stay in this tab. AI processing is not connected yet.
          </p>
        </section>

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
