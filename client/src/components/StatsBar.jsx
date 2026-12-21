export default function StatsBar({ stats }) {
  const failureShare = stats.total > 0 ? Math.round((stats.injectedFailures / stats.total) * 100) : 0
  const items = [
    { label: 'Requests (24h)', value: stats.total },
    { label: 'Served', value: stats.matched },
    { label: 'Injected failures', value: stats.injectedFailures, note: stats.total > 0 ? `${failureShare}%` : null },
    { label: 'Not found', value: stats.notFound },
    { label: 'Avg. response', value: `${stats.avgDurationMs} ms` },
  ]

  return (
    <dl className="stats">
      {items.map((item) => (
        <div key={item.label} className="stat">
          <dt>{item.label}</dt>
          <dd>
            {item.value}
            {item.note && <span className="muted small"> {item.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
