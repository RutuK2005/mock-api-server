# mock-api-server

A small server that lets you create fake REST APIs from a dashboard. You define an endpoint, say `GET /orders/:id`, and what it should return, and you get a real URL you can call from your frontend, Postman or the browser.

I built it for the Frigga Cloud Labs Software Developer Intern assessment.

## Why

On most projects I've worked on, the frontend is ready before the backend. You end up hardcoding JSON in components and then ripping it out later. With this you point the frontend at a mock URL instead, and switch the base URL once the real API exists.

The other thing I wanted was a way to test how a frontend behaves when the server is slow or flaky. Real APIs fail sometimes and it's hard to reproduce that on purpose, so every endpoint has a delay setting and a failure rate.

## What it does

- Projects, each with its own base URL like `http://localhost:5173/m/shop-app`
- Endpoints with a method, path, status code and JSON response
- Path params: `/orders/:id` matches `/orders/42`
- Templates in the response: `{"id": "{{params.id}}"}` returns `{"id": "42"}`. `{{query.x}}` works too
- Chaos settings per endpoint: delay (0 to 10s) and failure rate (0 to 100%) with the status to fail with (500, 503, 429...)
- Enable/disable an endpoint without deleting it (disabled returns 503)
- "Try it" panel to call an endpoint from the dashboard and see status, time and body
- Request log of every call to a project, filterable by outcome. Logs are deleted automatically after 24 hours
- Stats for the last 24 hours: total requests, served, injected failures, not found, average response time

If two routes can match the same request, the more specific one wins, so `/users/me` beats `/users/:id`. Adding `/orders/:orderId` when `/orders/:id` already exists is rejected, since they'd match exactly the same requests.

## Walkthrough

The screenshots use a sample project called "Store API", the backend for an online store that doesn't exist yet.

### 1. A project and its endpoints

![Endpoints page](docs/screenshots/endpoints.png)

Each project gets a base URL (`/m/store-api` here). Everything under it is served by the endpoints in the table.

The row tells you what each endpoint does: `/orders/:id` waits 1.2 seconds before answering, `/payments/:id/status` fails 40% of the time with a 503, and `/recommendations` is switched off. The boxes at the top count the requests from the last 24 hours.

### 2. Creating or editing an endpoint

![Endpoint editor](docs/screenshots/editor.png)

You pick the method, path and status code and write the JSON to send back. `{{params.id}}` gets replaced with whatever was in the URL. The Chaos section has the delay and failure settings.

### 3. Calling it from the dashboard

![Try it panel](docs/screenshots/try-it.png)

"Try" sends a real request to the mock URL. Here `/orders/ord_1001?currency=INR` came back with the id and currency filled in from the URL. It took 1227 ms because of the 1200 ms delay on this endpoint.

### 4. An injected failure

![Injected failure](docs/screenshots/try-failure.png)

Calling the flaky payments endpoint a few times eventually returns a 503. The dashboard marks it as an injected failure so you know it was on purpose and not a bug in the server.

### 5. Calling it from outside

The mock URLs are normal HTTP, so curl, Postman or your own frontend can call them:

```
$ curl -i "http://localhost:5000/m/store-api/orders/42?currency=INR"
HTTP/1.1 200 OK
X-Mock-Endpoint: GET /orders/:id
Content-Type: application/json; charset=utf-8

{"id":"42","status":"shipped","currency":"INR"}
```

The `X-Mock-Endpoint` header says which endpoint matched, which helps when two paths look alike.

### 6. Request log

![Request log](docs/screenshots/request-log.png)

Every call to the project shows up here, including ones that didn't match anything (404) and ones to disabled endpoints. You can filter by outcome.

![Request details](docs/screenshots/log-details.png)

Clicking a row shows the query string and request body that were sent.

### 7. Clashing routes are rejected

![Validation error](docs/screenshots/validation.png)

`/orders/:orderId` would match exactly the same URLs as the existing `/orders/:id`, so saving it is refused with a message saying which endpoint it clashes with.

## Tech stack

- **MongoDB** (Atlas) with Mongoose
- **Express 5** on **Node.js**
- **React 19** with Vite and React Router
- zod for request validation
- helmet, cors and express-rate-limit
- Vitest, Supertest and mongodb-memory-server for tests

## How it's put together

```
server/
  src/
    app.js            express app, middleware, route mounting
    server.js         connects to MongoDB and starts listening
    models/           Project, Endpoint, RequestLog
    routes/
      projects.js     /api/projects
      endpoints.js    /api/projects/:id/endpoints and /api/endpoints/:id
      logs.js         /api/projects/:id/logs and /stats
      mock.js         /m/:slug/*  (the actual mock server)
    lib/
      pathPattern.js  route matching and specificity
      template.js     {{params.x}} / {{query.x}} replacement
      chaos.js        failure roll
    validation/       zod schemas
    middleware/       validation helpers and the error handler
  tests/
client/
  src/
    pages/            HomePage, ProjectPage
    components/       sidebar, endpoint table and form, try panel, request log
    lib/api.js        fetch wrapper for the API
```

There are two kinds of routes on the server:

- `/api/...` is the dashboard's own API (CRUD for projects and endpoints, logs, stats). CORS only allows the dashboard's origin.
- `/m/:slug/...` is the mock server. One catch-all route takes the request, finds the project by slug, loads that project's endpoints for the method, picks the best matching path, waits for the delay, rolls for a failure, then sends the response and writes a log entry. CORS is open here because any app under test needs to call it.

The mock routes and the dashboard API have separate rate limits (300 requests a minute each), so hammering a mock can't lock you out of the dashboard.

Errors always come back as JSON. Validation errors include which field failed:

```json
{
  "error": "Validation failed",
  "details": [{ "field": "path", "message": "Path must start with \"/\"" }]
}
```

### API

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/projects` | List projects with endpoint counts |
| POST | `/api/projects` | Create a project (slug is made from the name if not given) |
| GET, PATCH, DELETE | `/api/projects/:projectId` | Get, rename or delete a project (delete also removes its endpoints and logs) |
| GET, POST | `/api/projects/:projectId/endpoints` | List or add endpoints |
| GET, PATCH, DELETE | `/api/endpoints/:endpointId` | Get, edit or delete an endpoint |
| GET, DELETE | `/api/projects/:projectId/logs` | Latest logs (`?limit=`, `?outcome=`) or clear them |
| GET | `/api/projects/:projectId/stats` | Counts for the last 24h |
| any | `/m/:slug/*` | Mock endpoints |

## Running it locally

You need Node.js 22 or newer and a MongoDB database. A free MongoDB Atlas cluster works, or a local MongoDB.

1. Clone and install

   ```
   git clone https://github.com/RutuK2005/mock-api-server.git
   cd mock-api-server
   npm --prefix server install
   npm --prefix client install
   ```

2. Create `server/.env` from the example and put in your connection string

   ```
   cp server/.env.example server/.env
   ```

   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/mock-api
   PORT=5000
   CLIENT_ORIGIN=http://localhost:5173
   ```

   On Atlas, also allow your IP under Network Access.

3. Start the API and the dashboard in two terminals

   ```
   npm --prefix server run dev
   ```

   ```
   npm --prefix client run dev
   ```

4. Open http://localhost:5173

Vite forwards `/api` and `/m` to the Express server on port 5000, so in development you can call mocks through either port.

### Quick try with curl

After creating a project called "Shop App" and an endpoint `GET /orders/:id` with body `{"id": "{{params.id}}", "status": "shipped"}`:

```
curl http://localhost:5000/m/shop-app/orders/7
{"id":"7","status":"shipped"}
```

## Testing

```
npm --prefix server test
```

31 tests. They run against an in-memory MongoDB, so they don't need your database. They cover:

- route matching, specificity and duplicate detection
- the failure roll and templating
- the API: validation errors, duplicate slugs, bad ids, cascade delete
- the mock server: templated responses, 404s, injected failures, disabled endpoints, HEAD, 204, logs and stats

The client has no automated tests. I tested it by hand: creating and editing endpoints, the try panel, the log filters, switching between projects, and stopping the API to check the error and retry states. For the project-switching fix I slowed one project's requests down in the browser and switched quickly between projects to check the page never shows the wrong project.

`npm --prefix client run lint` and `npm --prefix client run build` both pass.

## Known limitations

- No login. Anyone who can reach the dashboard can edit anything. Fine for running locally, not for putting it on the internet as is.
- Templates only work inside string values, and always produce strings. `"{{params.id}}"` gives `"42"`, not `42`.
- The request log shows the latest 50 entries (200 max via the API). There's no paging.
- Logs are polled every 3 seconds, not pushed.
- Paths only support plain segments and `:params`. No wildcards or regex.
- Response bodies are limited to 50 KB and request bodies to 100 KB.
- If you save an endpoint and switch to another project before the save finishes, the endpoint can show up in the wrong project's list until you reload. Nothing is saved wrongly, it's just the list on screen.
- In development React runs the first data load twice (StrictMode), so you'll see two requests in the Network tab. Doesn't happen in a production build.
- Not deployed anywhere yet.

## Using Code0

The assessment asked us to use the Code0 VS Code extension. I used it with Claude as the provider, mostly on the dashboard after the first version was working. I also used an AI assistant while building other parts of the project, but the tasks below were done in Code0.

### 1. Fixing React lint warnings

**What I asked:** the linter reported three `set-state-in-effect` warnings in `App.jsx`, `RequestLog.jsx` and `ProjectPage.jsx`. I asked Code0 to explain each one and fix them without changing behaviour.

**What it did:** it ran the linter itself and explained each warning. Two of them were harmless: the state was only set after an `await`, the linter just can't tell. The third was a real issue: when you switched projects, the page rendered once with the old project's tab and Try panel before resetting them. It moved that reset into render (React's recommended way to reset state when a prop changes) and changed the loaders to only set state in promise callbacks. It also explained why it didn't use `key={projectId}`, which would have caused a "Loading..." flash on every switch.

**What I checked:** lint shows no warnings, the build passes, the server tests still pass. Code0 said it hadn't tried it in a browser, so I did: opened the Try panel and the Request log, switched projects, and both reset properly.

**Result:** commit "Fix set-state-in-effect lint warnings in data loading".

### 2. Retry when projects fail to load

**What I asked:** I told it there was a problem in `App.jsx`. A local commit of mine had broken the file.

**What it did:** at first it said the file was fine, because it compared it to the latest commit, and that commit was the broken one. Once it ran the build it found all four syntax errors and restored them. While going through the file it also listed weak spots in the sidebar: if the first load of projects failed, nothing retried, and if a later refresh failed you couldn't tell the list was out of date. I asked it to fix those. It added a Retry button and a clearer message. It left a third point alone (the double request in development) and explained why that one is expected.

**What I checked:** stopped the API, reloaded the dashboard, saw the error with the Retry button. Started the API again, clicked Retry, projects loaded.

**Result:** commit "Show a retry button when projects fail to load".

### 3. Race condition when switching projects

**What I asked:** using the Bug Hunter agent, I asked whether switching projects quickly could let an old response overwrite the new project, and to fix it if so.

**What it did:** it confirmed the race and walked through how it happens: open A, then B, B's response arrives, then A's slower one arrives and overwrites the page. It also found the same problem in two places I hadn't asked about: stats (fetched from several places on a timer) and the request log filters. The fix ignores responses for a project you've already left (a flag set in the effect's cleanup), stats check which project is open, and the log only applies its latest request. It pointed out one more related case but didn't touch it because it was out of scope. That one is in the known limitations above.

**What I checked:** I delayed one project's requests by 2.5 seconds in the browser and switched quickly to another project. Before the fix, the address bar showed the second project but the page showed the first one's name and endpoints. After the fix it stays on the right project.

**Result:** commit "Ignore late responses after switching project or log filter".

### What I thought of it

Good:
- Explanations were clear and it explained what it chose not to do, not just what it did.
- It ran lint and build on its own before saying it was done.
- It stayed in scope and asked before going further.
- It was upfront that it hadn't tested anything in a browser.

Not so good:
- It can't check UI behaviour itself, so anything visual or timing-related is still on you.
- When I reported "there's an issue in App.jsx" it took a few rounds before it ran the build, which would have found the problem straight away.
- Its comments are long paragraphs. I shortened them to match the rest of the code.
