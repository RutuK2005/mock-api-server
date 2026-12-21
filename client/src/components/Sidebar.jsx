import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'

export default function Sidebar({ projects, loading, error, onChanged }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [retrying, setRetrying] = useState(false)

  async function retryLoad() {
    setRetrying(true)
    await onChanged() // errors end up in `error`, this doesn't throw
    setRetrying(false)
  }

  async function handleCreate(event) {
    event.preventDefault()
    if (!name.trim()) {
      setFormError('Give the project a name')
      return
    }
    setSaving(true)
    try {
      const project = await api.createProject({ name: name.trim() })
      setName('')
      setFormError('')
      await onChanged()
      navigate(`/projects/${project._id}`)
    } catch (err) {
      setFormError(err.fieldErrors().name ?? err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="/favicon.svg" alt="" width="22" height="22" />
        <span>Mocklab</span>
      </div>

      <form className="new-project" onSubmit={handleCreate}>
        <label htmlFor="new-project-name" className="sidebar-label">New project</label>
        <div className="inline-field">
          <input
            id="new-project-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Shop App"
            maxLength={60}
          />
          <button type="submit" disabled={saving}>Add</button>
        </div>
        {formError && <p className="field-error">{formError}</p>}
      </form>

      <p className="sidebar-label">Projects</p>
      {loading && <p className="muted small">Loading...</p>}
      {error && (
        <p className="field-error">
          {projects.length > 0 ? `Couldn't refresh projects: ${error}` : error}
          <button type="button" className="link-button" onClick={retryLoad} disabled={retrying}>
            {retrying ? 'Retrying...' : 'Retry'}
          </button>
        </p>
      )}
      {!loading && !error && projects.length === 0 && <p className="muted small">No projects yet.</p>}
      <nav className="project-list">
        {projects.map((project) => (
          <NavLink key={project._id} to={`/projects/${project._id}`} className="project-link">
            <span className="project-name">{project.name}</span>
            <span className="count">{project.endpointCount}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
