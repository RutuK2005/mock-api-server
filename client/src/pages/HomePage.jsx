export default function HomePage({ hasProjects }) {
  return (
    <div className="home">
      <h1>Mock APIs for when the backend is not ready yet</h1>
      <p className="muted">
        Define an endpoint, get a real URL that returns your JSON, and add delay or random
        failures to see how your app copes with a slow or broken server.
      </p>
      <ol className="steps">
        <li>Create a project in the sidebar. It gets its own base URL.</li>
        <li>Add endpoints such as <code>GET /orders/:id</code> with the response to send back.</li>
        <li>Call them from your app, Postman or the browser, and watch the request log.</li>
      </ol>
      {hasProjects && <p className="muted">Pick a project on the left to get started.</p>}
    </div>
  )
}
