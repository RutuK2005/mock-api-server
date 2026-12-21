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

## Code0

The assessment asked us to use the Code0 extension so I used it for a few things on the frontend after the first version was working (with Claude as the provider). I used AI for other bits of the project too, but these three were done in Code0.

1. **Lint warnings** - the react linter had 3 `set-state-in-effect` warnings. Code0 explained that 2 of them didn't really matter since the state was only set after an await, but the third one was a real issue, when you switched projects the old tab and try panel stayed open for one render. It fixed all 3. It hadn't checked anything in the browser so I did that myself after, switched between projects a bunch and everything resets fine now.

2. **Retry button** - I'd messed up App.jsx in a local commit and asked it to look. It first said the file was fine (it was comparing against the broken commit lol), then ran the build and found the errors. While doing that it noticed nothing retries if loading projects fails, so I got it to add a retry button. Tested by stopping the API and starting it again.

3. **Race condition** - used the Bug Hunter agent to check if switching projects quickly could show the wrong project. It could, a slow response from the previous project could land after the new one and overwrite it. It also found the same thing in the stats and log filters and fixed those too. I tested it by delaying one project's requests by 2.5s in devtools and switching fast, before the fix it showed the wrong project, after it doesn't.

Overall it was useful, especially for explaining why something was happening. Main thing is it can't test UI stuff on its own so you still have to check that yourself. Also its comments were way too long so I trimmed them.
