import MethodBadge from './MethodBadge.jsx'

export default function EndpointTable({ endpoints, onEdit, onDelete, onToggle, onTry }) {
  if (endpoints.length === 0) {
    return (
      <div className="empty">
        <p>No endpoints yet.</p>
        <p className="muted small">Add one to get a working URL you can call right away.</p>
      </div>
    )
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Endpoint</th>
          <th>Status</th>
          <th>Delay</th>
          <th>Failures</th>
          <th>Enabled</th>
          <th aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {endpoints.map((endpoint) => (
          <tr key={endpoint._id} className={endpoint.enabled ? '' : 'disabled-row'}>
            <td>
              <div className="endpoint-cell">
                <MethodBadge method={endpoint.method} />
                <code>{endpoint.path}</code>
              </div>
              {endpoint.description && <div className="muted small">{endpoint.description}</div>}
            </td>
            <td><code>{endpoint.status}</code></td>
            <td>{endpoint.delayMs > 0 ? `${endpoint.delayMs} ms` : <span className="muted">none</span>}</td>
            <td>
              {endpoint.failureRate > 0
                ? <span className="chaos-tag">{endpoint.failureRate}% ({endpoint.failureStatus})</span>
                : <span className="muted">none</span>}
            </td>
            <td>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={endpoint.enabled}
                  onChange={() => onToggle(endpoint)}
                  aria-label={`Enable ${endpoint.method} ${endpoint.path}`}
                />
                <span />
              </label>
            </td>
            <td className="actions">
              <button type="button" className="secondary small-button" onClick={() => onTry(endpoint)}>Try</button>
              <button type="button" className="secondary small-button" onClick={() => onEdit(endpoint)}>Edit</button>
              <button type="button" className="danger small-button" onClick={() => onDelete(endpoint)}>Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
