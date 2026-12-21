import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, mockBaseUrl } from '../lib/api.js'
import EndpointTable from '../components/EndpointTable.jsx'
import EndpointForm from '../components/EndpointForm.jsx'
import TryPanel from '../components/TryPanel.jsx'
import RequestLog from '../components/RequestLog.jsx'
import StatsBar from '../components/StatsBar.jsx'

const EMPTY_STATS = { total: 0, matched: 0, injectedFailures: 0, notFound: 0, avgDurationMs: 0 }

export default function ProjectPage({ onProjectsChanged }) {
  const { projectId } = useParams()
  const navigate = useNavigate()

  const [project, setProject] = useState(null)
  const [endpoints, setEndpoints] = useState([])
  const [stats, setStats] = useState(EMPTY_STATS)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('endpoints')
  const [editing, setEditing] = useState(null) // null = closed, {} = new, endpoint = edit
  const [trying, setTrying] = useState(null)
  const [copied, setCopied] = useState(false)
  const [logRefresh, setLogRefresh] = useState(0)

  // stats load from several places, drop responses for a project we already left
  const openProjectId = useRef(projectId)
  useLayoutEffect(() => {
    openProjectId.current = projectId
  }, [projectId])

  const loadStats = useCallback(async () => {
    try {
      const next = await api.getStats(projectId)
      if (openProjectId.current === projectId) setStats(next)
    } catch {
      // not critical, ignore
    }
  }, [projectId])

  // reset tab/try panel when switching projects (during render, not in an effect)
  const [shownProjectId, setShownProjectId] = useState(projectId)
  if (projectId !== shownProjectId) {
    setShownProjectId(projectId)
    setTab('endpoints')
    setTrying(null)
    setError('')
  }

  useEffect(() => {
    // ignore a slow response if we switched project meanwhile
    let left = false
    Promise.all([api.getProject(projectId), api.listEndpoints(projectId)]).then(
      ([p, e]) => {
        if (left) return
        setProject(p)
        setEndpoints(e)
        loadStats()
      },
      (err) => {
        if (left) return
        setProject(null)
        setError(err.status === 404 ? 'This project does not exist anymore.' : err.message)
      },
    )
    return () => {
      left = true
    }
  }, [projectId, loadStats])

  useEffect(() => {
    const timer = setInterval(loadStats, 5000)
    return () => clearInterval(timer)
  }, [loadStats])

  if (error) return <p className="form-error">{error}</p>
  if (!project) return <p className="muted">Loading...</p>

  const baseUrl = mockBaseUrl(project.slug)

  async function copyBaseUrl() {
    await navigator.clipboard.writeText(baseUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  async function deleteProject() {
    if (!window.confirm(`Delete "${project.name}" with all its endpoints and logs?`)) return
    try {
      await api.deleteProject(project._id)
      await onProjectsChanged()
      navigate('/')
    } catch (err) {
      setError(err.message)
    }
  }

  async function deleteEndpoint(endpoint) {
    if (!window.confirm(`Delete ${endpoint.method} ${endpoint.path}?`)) return
    try {
      await api.deleteEndpoint(endpoint._id)
      if (trying?._id === endpoint._id) setTrying(null)
      setEndpoints((list) => list.filter((e) => e._id !== endpoint._id))
      onProjectsChanged()
    } catch (err) {
      window.alert(err.message)
    }
  }

  async function toggleEndpoint(endpoint) {
    try {
      const updated = await api.updateEndpoint(endpoint._id, { enabled: !endpoint.enabled })
      setEndpoints((list) => list.map((e) => (e._id === updated._id ? updated : e)))
    } catch (err) {
      window.alert(err.message)
    }
  }

  function handleSaved(saved) {
    setEditing(null)
    setEndpoints((list) => {
      const exists = list.some((e) => e._id === saved._id)
      const next = exists ? list.map((e) => (e._id === saved._id ? saved : e)) : [...list, saved]
      return next.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method))
    })
    if (trying?._id === saved._id) setTrying(saved)
    onProjectsChanged()
  }

  return (
    <div className="project-page">
      <header className="page-header">
        <div>
          <h1>{project.name}</h1>
          <div className="base-url-row">
            <code>{baseUrl}</code>
            <button type="button" className="link-button" onClick={copyBaseUrl}>{copied ? 'Copied' : 'Copy'}</button>
          </div>
        </div>
        <button type="button" className="danger" onClick={deleteProject}>Delete project</button>
      </header>

      <StatsBar stats={stats} />

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'endpoints'} className={tab === 'endpoints' ? 'active' : ''} onClick={() => setTab('endpoints')}>
          Endpoints <span className="count">{endpoints.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'logs'} className={tab === 'logs' ? 'active' : ''} onClick={() => setTab('logs')}>
          Request log
        </button>
        {tab === 'endpoints' && (
          <button type="button" className="tabs-action" onClick={() => setEditing({})}>New endpoint</button>
        )}
      </div>

      {tab === 'endpoints' ? (
        <>
          {trying && (
            <TryPanel
              key={trying._id}
              baseUrl={baseUrl}
              endpoint={trying}
              onClose={() => setTrying(null)}
              onSent={() => {
                loadStats()
                setLogRefresh((n) => n + 1)
              }}
            />
          )}
          <EndpointTable
            endpoints={endpoints}
            onEdit={setEditing}
            onDelete={deleteEndpoint}
            onToggle={toggleEndpoint}
            onTry={setTrying}
          />
        </>
      ) : (
        <RequestLog projectId={project._id} refreshKey={logRefresh} onCleared={loadStats} />
      )}

      {editing && (
        <EndpointForm
          projectId={project._id}
          endpoint={editing._id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
