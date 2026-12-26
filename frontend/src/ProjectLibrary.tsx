import { useEffect, useState } from 'react'
import { errorMessage } from './intentApi'
import { getProject, listProjects } from './projectApi'
import type { Project, ProjectSummary } from './projectApi'

type Props = {
  revision: number
  activeId?: string
  onSelect: (project: Project) => void
}

export default function ProjectLibrary({ revision, activeId, onSelect }: Props) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [error, setError] = useState('')
  const [opening, setOpening] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    listProjects()
      .then(data => {
        if (active) {
          setProjects(data)
          setError('')
        }
      })
      .catch(error => {
        if (active) setError(errorMessage(error))
      })
    return () => { active = false }
  }, [revision, refresh])

  async function open(id: string) {
    setOpening(id)
    setError('')
    try {
      onSelect(await getProject(id))
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setOpening(null)
    }
  }

  return (
    <section className="analysis-panel" aria-labelledby="projects-heading">
      <div className="section-heading">
        <h2 id="projects-heading">Saved workspaces</h2>
        <button type="button" className="secondary-button" onClick={() => setRefresh(value => value + 1)}>
          Refresh
        </button>
      </div>
      <p className="muted">Stored on this computer by the local backend.</p>
      {error && <p role="alert" className="error-message">{error}</p>}
      {projects === null && !error && <p className="muted">Loading workspaces...</p>}
      {projects?.length === 0 && <p className="muted">No saved workspaces yet. Analyze an intention to create one.</p>}
      <div className="project-list">
        {projects?.map(project => (
          <button
            type="button"
            key={project.id}
            className={`project-row ${activeId === project.id ? 'active' : ''}`}
            disabled={opening !== null}
            aria-pressed={activeId === project.id}
            onClick={() => open(project.id)}
          >
            <span>
              <strong>{project.title}</strong>
              <small>{project.tool} · {project.mode}</small>
            </span>
            <span className="muted">
              {opening === project.id
                ? 'Opening...'
                : `${project.confirmed_requirements}/${project.total_requirements} confirmed`}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
