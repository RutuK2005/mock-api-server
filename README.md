# mock-api-server

Fake REST APIs you can set up from a dashboard. Add an endpoint like `GET /orders/:id`, give it some JSON, and you get a real URL to call from your frontend or postman.

Made this for the Frigga Cloud Labs SDE intern assessment.

Why: frontend is usually ready before the backend and you end up hardcoding json everywhere. Also wanted a way to test how the UI behaves when the API is slow or randomly fails, since thats hard to reproduce with a real server.

## Features

- projects, each with its own base url (`/m/<project-slug>`)
- endpoints with method, path, status code and JSON body
- path params, `/orders/:id` matches `/orders/42`
- use `{{params.id}}` or `{{query.x}}` in the response to echo values back
- delay (up to 10s) and failure rate per endpoint, plus which status to fail with
- turn endpoints on/off without deleting them
- "Try" button to call an endpoint from the dashboard
- request log for every call (kept 24h) and basic stats
- more specific routes win (`/users/me` over `/users/:id`), and routes that would clash are rejected

## Screenshots

Endpoints for a sample "Store API" project. `/orders/:id` has a 1.2s delay, the payments one fails 40% of the time.

![Endpoints](docs/screenshots/endpoints.png)

Editing an endpoint:

![Editor](docs/screenshots/editor.png)

Trying it, the id and currency come from the url, and it took ~1.2s because of the delay:

![Try it](docs/screenshots/try-it.png)

When the random failure hits:

![Injected failure](docs/screenshots/try-failure.png)

Request log:

![Request log](docs/screenshots/request-log.png)

Adding `/orders/:orderId` when `/orders/:id` exists gets rejected since they match the same urls:

![Validation](docs/screenshots/validation.png)

Calling it with curl works too:

```
$ curl -i "http://localhost:5000/m/store-api/orders/42?currency=INR"
HTTP/1.1 200 OK
X-Mock-Endpoint: GET /orders/:id

{"id":"42","status":"shipped","currency":"INR"}
```

## Tech

MongoDB (Atlas) + Mongoose, Express 5, React 19 with Vite, Node 22. zod for validation, helmet/cors/express-rate-limit. Tests with vitest, supertest and mongodb-memory-server.

## How it works

```
server/src
  routes/     projects, endpoints, logs, mock.js (the actual mock server)
  lib/        path matching, templating, failure roll
  models/     Project, Endpoint, RequestLog
client/src
  pages/      home, project page
  components/ endpoint table + form, try panel, request log, sidebar
```

Two sets of routes on the server:

- `/api/*` is what the dashboard uses (CRUD for projects/endpoints, logs, stats). CORS only allows the dashboard.
- `/m/:slug/*` is the mock server. It finds the project, picks the best matching endpoint, waits for the delay, rolls for a failure, sends the response and writes a log. CORS is open here because any app needs to be able to call it.

Both have their own rate limit so spamming a mock doesn't block the dashboard. Errors are always JSON, and validation errors say which field was wrong.

## Running it

Need Node 22+ and a MongoDB (free Atlas cluster is fine).

```
git clone https://github.com/RutuK2005/mock-api-server.git
cd mock-api-server
npm --prefix server install
npm --prefix client install
cp server/.env.example server/.env
```

Put your connection string in `server/.env`:

```
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/mock-api
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

(on Atlas you also have to allow your IP under Network Access)

Then in two terminals:

```
npm --prefix server run dev
npm --prefix client run dev
```

and open http://localhost:5173

## Tests

```
npm --prefix server test
```

31 tests, runs on an in-memory mongo so no db needed. Covers route matching, templating, validation, the API and the mock server (delays, failures, 404s, disabled endpoints, logs).

No automated tests on the frontend, I tested that by hand. Lint and build both pass.

## Known limitations

- no login, so don't put it on the internet as is
- templates only work inside strings, `"{{params.id}}"` gives `"42"` not `42`
- log only shows latest 50, no paging. Polls every 3s instead of pushing
- paths are just plain segments and `:params`, no wildcards
- if you save an endpoint and switch project before it finishes, it can show in the wrong list until refresh (only on screen, data is fine)
- not deployed anywhere

## Using Code0

We had to use the Code0 VS Code extension for this. I used it (with Claude as the provider) mostly on the frontend once the first version was working. I did use AI help for other parts of the project too, but these three were done in Code0.

**1. React lint warnings**

The linter had 3 `set-state-in-effect` warnings. Asked Code0 to explain them and fix without changing behaviour. It said two were harmless (state was only set after an await, the linter just can't see that) but the third was real, switching projects rendered once with the old project's tab and try panel still open. It moved the reset into render and explained why it didn't just use `key={projectId}` (would flash "Loading..." on every switch).

Checked: lint clean, build and tests pass. It hadn't tested in the browser so I did, switching projects now resets everything properly.

**2. Retry button**

I had broken App.jsx in a local commit and told it there was an issue. First it said the file was fine because it compared against that same broken commit. Once it ran the build it found the 4 syntax errors and fixed them. It also pointed out that if loading projects fails nothing ever retries, so I had it add a Retry button and a clearer error.

Checked: stopped the API, got the error + Retry, started it again, clicked Retry, projects loaded.

**3. Race condition when switching projects**

Asked the Bug Hunter agent if switching projects fast could let an old response overwrite the new one. It confirmed it (open A, then B, A's slow response lands last and overwrites the page) and found the same issue in stats and the log filters. Fixed with a cleanup flag in the effect and a request counter for the log. It noticed one more related case but left it since it was out of scope (thats the one in limitations).

Checked: slowed one project's requests by 2.5s in the browser and switched quickly. Before the fix the page showed the wrong project, after it stays correct.

**Thoughts**

Good: explains its reasoning, runs lint/build itself, stays in scope and says when it hasn't tested something.

Not so good: can't check UI stuff itself so thats still on you. It took a few tries before running the build on the App.jsx issue, which would have found it straight away. Comments it writes are pretty long, I cut them down.
