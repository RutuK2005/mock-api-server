export default function HomePage({ hasProjects }) {
  return (
    <div className="home">
      <h1>Mock API Server</h1>
      <p className="muted">
        Each project gets a base URL. Endpoints under it return the JSON you set, with
        optional delay and random failures.
      </p>
      <ol className="steps">
        <li>Create a project in the sidebar. It gets its own base URL.</li>
        <li>Add endpoints such as <code>GET /orders/:id</code> with the response to send back.</li>
        <li>Call them from your app, Postman or the browser, and watch the request log.</li>
      </ol>
      {hasProjects && <p className="muted">Select a project on the left.</p>}
    </div>
  )
}
