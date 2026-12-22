# Bug Fix Report: Smart Campus Service Request API

## Bugs fixed

| # | File | Problem | Effect | Fix |
|---|---|---|---|---|
| 1 | `src/models/ServiceRequest.js` | Missing comma after the `priority` field | Syntax error, the app could not start | Added the comma |
| 2 | `src/middleware/auth.js` | `role = 'admin'` (assignment) instead of `===` | Any logged-in student could use admin routes | Changed to `===` |
| 3 | `src/routes/requests.js` | `GET /:id` had no ownership check | A student could read another student's request | Returns 403 unless owner or admin |
| 4 | `src/utils/workflow.js` | `next > current` allowed skipping steps | `Submitted` could jump to `Closed` | Only `current + 1` is allowed |
| 5 | `src/routes/requests.js` | Statistics excluded only `Resolved` | `Closed` requests were counted as unresolved | Counts only `Submitted`, `Assigned`, `In Progress` |
| 6 | `src/models/User.js` | User object returned as stored | Password hash was sent in register, login and `/me` | Removed `password` in `toJSON` |
| 7 | `src/middleware/errorHandler.js` | Stack trace and internal messages sent to the client | Leaked server details | Only `message` is sent; 500 errors say `Internal server error` |
| 8 | `src/middleware/errorHandler.js` | Database errors were not mapped | Invalid id or too long description gave 500 | Now 400; duplicate key gives 409 |
| 9 | `src/models/User.js` | Email index declared twice | Mongoose warning on every start | Removed the extra index |

## Testing

`tests/bugs.test.js` adds 7 regression tests for bugs 2 to 8. Bug 1 is a syntax error, caught by lint.

| Check | Before | After |
|---|---|---|
| `npm run lint` | 3 errors | 0 errors |
| Bug tests (run with only bug 1 repaired) | 7 failed | 7 passed |
| Smoke tests (same condition) | 3 passed | 3 passed |

Tested with MongoDB 8.0. `npm run seed`, server start and login were also checked.

## How to run

1. `npm install`
2. Copy `.env.example` to `.env`, then set `MONGODB_URI` and `JWT_SECRET`
3. `npm run seed` (this deletes existing users and requests in that database)
4. `npm start`
5. `npm test`

## Changes for Vercel deployment

- `src/middleware/db.js` (new): connects to MongoDB on the first `/api` request.
- `src/config.js`: in production the app refuses to start without `JWT_SECRET`.
- `src/seed.js`: the admin password can be set with `SEED_ADMIN_PASSWORD`.

On Vercel, set `MONGODB_URI` (Atlas), `JWT_SECRET` and `JWT_EXPIRES_IN` under Environment Variables. The `.env` file is not uploaded to GitHub.

## Frontend added

`public/` contains the web client (login, register, request list with filters and pages, create, edit, delete, admin assign, status change and statistics). It is served by the same app, so one deployment covers both.

Checked in Chromium: register, create, edit, delete, admin assign, status change, reload with a saved session and a 380px wide screen. This check found one bug (the form stayed in Register mode after logout), which is fixed.
