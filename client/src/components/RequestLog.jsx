import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { timeAgo } from '../lib/format.js'

const OUTCOMES = [
  { value: '', label: 'All' },
  { value: 'matched', label: 'Matched' },
  { value: 'injected-failure', label: 'Injected failures' },
  { value: 'not-found', label: 'Not found' },
  { value: 'disabled', label: 'Disabled' },
]

const POLL_MS = 3000

export default function RequestLog({ projectId, refreshKey, onCleared }) {
  const [logs, setLogs] = useState([])
  const [outcome, setOutcome] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [error, setError] = useState('')

  // polls and filter changes can overlap, only the latest response wins
  const latestRequest = useRef(0)
  const load = useCallback(() => {
    const request = ++latestRequest.current
    return api.listLogs(projectId, { outcome }).then(
      (list) => {
        if (request !== latestRequest.current) return
        setLogs(list)
        setError('')
      },
      (err) => {
        if (request !== latestRequest.current) return
        setError(err.message)
      },
    )
  }, [projectId, outcome])

  // poll so requests from other apps show up
  useEffect(() => {
    load()
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [load, refreshKey])

  async function clear() {
    if (!window.confirm('Delete all request logs for this project?')) return
    try {
      await api.clearLogs(projectId)
      await load()
      onCleared()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Filter by outcome">
          {OUTCOMES.map((o) => (
            <button
              key={o.value}
              type="button"
              className={outcome === o.value ? 'active' : ''}
              onClick={() => setOutcome(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <span className="muted small">Refreshes every {POLL_MS / 1000}s, kept for 24h</span>
        <button type="button" className="secondary small-button" onClick={clear} disabled={logs.length === 0}>
          Clear log
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {logs.length === 0 ? (
        <div className="empty">
          <p>No requests yet.</p>
          <p className="muted small">Calls to this project&apos;s mock URL will appear here.</p>
        </div>
      ) : (
        <table className="table log-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Request</th>
              <th>Status</th>
              <th>Outcome</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <LogRow
                key={log._id}
                log={log}
                open={expanded === log._id}
                onToggle={() => setExpanded(expanded === log._id ? null : log._id)}
              />
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function LogRow({ log, open, onToggle }) {
  const hasQuery = log.query && Object.keys(log.query).length > 0
  return (
    <>
      <tr className="clickable" onClick={onToggle}>
        <td className="muted" title={new Date(log.createdAt).toLocaleString()}>{timeAgo(log.createdAt)}</td>
        <td><code>{log.method} {log.path}</code></td>
        <td><span className={`status-pill ${log.status < 400 ? 'ok' : 'fail'}`}>{log.status}</span></td>
        <td><span className={`outcome outcome-${log.outcome}`}>{log.outcome.replace('-', ' ')}</span></td>
        <td>{log.durationMs} ms</td>
      </tr>
      {open && (
        <tr className="log-details">
          <td colSpan={5}>
            <div className="details-grid">
              <div>
                <h4>Query</h4>
                <pre className="mono">{hasQuery ? JSON.stringify(log.query, null, 2) : '(none)'}</pre>
              </div>
              <div>
                <h4>Request body</h4>
                <pre className="mono">{log.requestBody == null ? '(none)' : JSON.stringify(log.requestBody, null, 2)}</pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
