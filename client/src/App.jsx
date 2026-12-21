import { useCallback, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { api } from './lib/api.js'
import Sidebar from './components/Sidebar.jsx'
import ProjectPage from './pages/ProjectPage.jsx'
import HomePage from './pages/HomePage.jsx'

export default function App() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // State is only set in the promise callbacks, after the request settles, so
  // calling this from the mount effect below never sets state synchronously.
  const loadProjects = useCallback(
    () =>
      api
        .listProjects()
        .then(
          (list) => {
            setProjects(list)
            setError('')
          },
          (err) => setError(err.message),
        )
        .finally(() => setLoading(false)),
    [],
  )

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  return (
    <div className="layout">
      <Sidebar projects={projects} loading={loading} error={error} onChanged={loadProjects} />
      <main className="content">
        <Routes>
          <Route path="/" element={<HomePage hasProjects={projects.length > 0} />} />
          <Route path="/projects/:projectId" element={<ProjectPage onProjectsChanged={loadProjects} />} />
          <Route path="*" element={<HomePage hasProjects={projects.length > 0} />} />
        </Routes>
      </main>
    </div>
  )
}
