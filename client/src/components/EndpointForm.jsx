import { useState } from 'react'
import Modal from './Modal.jsx'
import { api } from '../lib/api.js'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const NUMERIC = ['status', 'delayMs', 'failureRate', 'failureStatus']

const EMPTY = {
  method: 'GET',
  path: '/',
  description: '',
  status: 200,
  bodyText: '{\n  "message": "ok"\n}',
  delayMs: 0,
  failureRate: 0,
  failureStatus: 500,
  enabled: true,
}

function toFormState(endpoint) {
  if (!endpoint) return EMPTY
  return {
    method: endpoint.method,
    path: endpoint.path,
    description: endpoint.description ?? '',
    status: endpoint.status,
    bodyText: endpoint.body === null ? '' : JSON.stringify(endpoint.body, null, 2),
    delayMs: endpoint.delayMs,
    failureRate: endpoint.failureRate,
    failureStatus: endpoint.failureStatus,
    enabled: endpoint.enabled,
  }
}

// Client-side checks give instant feedback; the server validates again.
function validate(form) {
  const errors = {}
  if (!form.path.startsWith('/')) errors.path = 'Path must start with "/"'
  if (!Number.isInteger(form.status) || form.status < 100 || form.status > 599) {
    errors.status = 'Status must be between 100 and 599'
  }
  if (form.delayMs < 0 || form.delayMs > 10000) errors.delayMs = 'Delay must be 0 to 10000 ms'
  if (form.failureRate < 0 || form.failureRate > 100) errors.failureRate = 'Failure rate must be 0 to 100'
  if (form.bodyText.trim()) {
    try {
      JSON.parse(form.bodyText)
    } catch (err) {
      errors.body = `Not valid JSON: ${err.message}`
    }
  }
  return errors
}

export default function EndpointForm({ projectId, endpoint, onClose, onSaved }) {
  const [form, setForm] = useState(() => toFormState(endpoint))
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (field) => (e) => {
    const { type, value, checked } = e.target
    const next = type === 'checkbox' ? checked : NUMERIC.includes(field) ? Number(value) : value
    setForm((f) => ({ ...f, [field]: next }))
  }

  function formatJson() {
    try {
      setForm((f) => ({ ...f, bodyText: JSON.stringify(JSON.parse(f.bodyText), null, 2) }))
      setErrors((e) => ({ ...e, body: undefined }))
    } catch (err) {
      setErrors((e) => ({ ...e, body: `Not valid JSON: ${err.message}` }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const { bodyText, ...rest } = form
    const payload = { ...rest, body: bodyText.trim() ? JSON.parse(bodyText) : null }

    setSaving(true)
    setServerError('')
    try {
      const saved = endpoint
        ? await api.updateEndpoint(endpoint._id, payload)
        : await api.createEndpoint(projectId, payload)
      onSaved(saved)
    } catch (err) {
      setErrors(err.fieldErrors?.() ?? {})
      setServerError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={endpoint ? 'Edit endpoint' : 'New endpoint'} onClose={onClose}>
      <form className="endpoint-form" onSubmit={handleSubmit} noValidate>
        <div className="row">
          <label className="field narrow">
            <span>Method</span>
            <select value={form.method} onChange={set('method')}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="field grow">
            <span>Path</span>
            <input className="mono" value={form.path} onChange={set('path')} placeholder="/orders/:id" />
            {errors.path && <small className="field-error">{errors.path}</small>}
          </label>
          <label className="field narrow">
            <span>Status</span>
            <input type="number" value={form.status} onChange={set('status')} min={100} max={599} />
            {errors.status && <small className="field-error">{errors.status}</small>}
          </label>
        </div>

        <label className="field">
          <span>Description <em className="muted">(optional)</em></span>
          <input value={form.description} onChange={set('description')} maxLength={280} />
        </label>

        <label className="field">
          <span className="label-row">
            Response body (JSON)
            <button type="button" className="link-button" onClick={formatJson}>Format</button>
          </span>
          <textarea
            className="mono"
            rows={9}
            value={form.bodyText}
            onChange={set('bodyText')}
            spellCheck={false}
            placeholder="Leave empty to send no body"
          />
          <small className="muted">
            Use <code>{'{{params.id}}'}</code> or <code>{'{{query.page}}'}</code> inside strings to echo values from the request.
          </small>
          {errors.body && <small className="field-error">{errors.body}</small>}
        </label>

        <fieldset className="chaos">
          <legend>Chaos</legend>
          <label className="field">
            <span>Delay: <strong>{form.delayMs} ms</strong></span>
            <input type="range" min={0} max={5000} step={100} value={form.delayMs} onChange={set('delayMs')} />
            {errors.delayMs && <small className="field-error">{errors.delayMs}</small>}
          </label>
          <div className="row">
            <label className="field grow">
              <span>Failure rate: <strong>{form.failureRate}%</strong></span>
              <input type="range" min={0} max={100} step={5} value={form.failureRate} onChange={set('failureRate')} />
            </label>
            <label className="field narrow">
              <span>Failure status</span>
              <select value={form.failureStatus} onChange={set('failureStatus')}>
                {[500, 502, 503, 504, 429, 408].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
        </fieldset>

        <label className="checkbox">
          <input type="checkbox" checked={form.enabled} onChange={set('enabled')} />
          Enabled
        </label>

        {serverError && <p className="form-error">{serverError}</p>}
        <footer className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save endpoint'}</button>
        </footer>
      </form>
    </Modal>
  )
}
