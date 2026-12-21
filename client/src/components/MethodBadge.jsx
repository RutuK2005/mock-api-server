export default function MethodBadge({ method }) {
  return <span className={`method method-${method.toLowerCase()}`}>{method}</span>
}
