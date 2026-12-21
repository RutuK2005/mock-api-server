import { useState } from 'react'
import MethodBadge from './MethodBadge.jsx'
import { examplePath } from '../lib/format.js'

const WITH_BODY = ['POST', 'PUT', 'PATCH']

export default function TryPanel({ baseUrl, endpoint, onClose, onSent }) {
  const [path, setPath] = useState(() => examplePath(endpoint.path))
  const [requestBody, setRequestBody] = useState('{}')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function send() {
    setSending(true)
    setError('')
    const started = performance.now()
    try {
      const options = { method: endpoint.method }
      if (WITH_BODY.includes(endpoint.method)) {
        JSON.parse(requestBody)
        options.headers = { 'Content-Type': 'application/json' }
        options.body = requestBody
      }
      const res = await fetch(`${baseUrl}${path.startsWith('/') ? path : `/${path}`}`, options)
      const text = await res.text()
      let body = text
      try {
        body = text ? JSON.stringify(JSON.parse(text), null, 2) : ''
      } catch {
        // Not JSON; show the raw text.
      }
      setResult({
        status: res.status,
        ok: res.ok,
        ms: Math.round(performance.now() - started),
        injected: res.headers.get('X-Mock-Injected-Failure') === 'true',
        body,
      })
      onSent()
    } catch (err) {
      setError(err instanceof SyntaxError ? 'Request body is not valid JSON' : 'Request failed. Is the API running?')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="try-panel">
      <header className="try-header">
        <h3>Try it</h3>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close">&times;</button>
      </header>
      <div className="try-url">
        <MethodBadge method={endpoint.method} />
        <span className="muted mono base-url">{baseUrl}</span>
        <input className="mono" value={path} onChange={(e) => setPath(e.target.value)} aria-label="Request path" />
        <button type="button" onClick={send} disabled={sending}>{sending ? 'Sending...' : 'Send'}</button>
      </div>
      {WITH_BODY.includes(endpoint.method) && (
        <textarea
          className="mono"
          rows={4}
          value={requestBody}
          onChange={(e) => setRequestBody(e.target.value)}
          aria-label="Request body"
          spellCheck={false}
        />
      )}
      {error && <p className="form-error">{error}</p>}
      {result && (
        <div className="try-result">
          <p>
            <span className={`status-pill ${result.ok ? 'ok' : 'fail'}`}>{result.status}</span>
            <span className="muted">{result.ms} ms</span>
            {result.injected && <span className="chaos-tag">injected failure</span>}
          </p>
          <pre className="mono">{result.body || '(empty body)'}</pre>
        </div>
      )}
    </section>
  )
}
