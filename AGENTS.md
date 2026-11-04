# AGENTS.md

## Project Shape
- This repo is a local Node server plus first-party static browser apps and vendored game examples.
- [server.js](server.js) listens on Render's `PORT` (or `3000` locally), redirects `/` to `/homepage/`, dispatches `/api/*` through Express, and serves all other files through its custom safe static resolver.
- Directory URLs serve the first alphabetically sorted `.html` file in that directory. HTML responses receive the shared [connection.js](connection.js) and [connection.css](connection.css) monitor automatically.
- First-party app entry points are [homepage](homepage), [auth](auth), [profile](profile), [filedestroyer](filedestroyer), [savethefile/host](savethefile/host), and [savethefile/user](savethefile/user). Keep each app's HTML, CSS, and JS local to its directory.
- [savethefile/games](savethefile/games) contains vendored/static example projects; change them only when a task clearly targets one of those subprojects and follow its local README.

## Working Rules
- Keep file names and folder names stable unless the task explicitly asks for a route or asset change.
- Prefer small, localized edits to the specific HTML/CSS/JS file for the feature being changed.
- Treat [server.js](server.js) as the owner of API routing, auth/session checks, SQLite access, task state transitions, encryption, expiry cleanup, and request logging.
- Do not expose `.save-the-file-data/` or encrypted `.bin` files through static routes. Uploaded task files must remain encrypted at rest and must not be returned after task resolution.
- Preserve server-authoritative ownership checks: hosts cannot defuse their own tasks; only an authenticated recipient can defuse through the recipient token.
- Add database changes through idempotent migrations or new tables. Do not delete or rebuild the existing SQLite database during normal development.
- Do not assume Express static serving, sockets, or a build pipeline are in use just because they are listed in [package.json](package.json); verify the actual runtime path first.
- Avoid broad refactors across the game folders; use each subproject's own README for app-specific conventions.

## Bug-Fixing Guidance
- Start with the owning path: API and task-state bugs belong in [server.js](server.js); page behavior belongs in the local `script.js`; layout and responsive issues belong in the local `style.css` or markup.
- Treat task state as authoritative. Resolved cards must display `resolved_remaining_ms`, expired and aborted tasks must not behave like active tasks, and host ownership / recipient-token checks must remain server-side.
- Build DOM from text-safe APIs for user-controlled titles, filenames, conditions, and usernames. Do not add interpolated user data to `innerHTML` without a deliberate sanitizer.
- Validate cross-window messages in [savethefile/user/script.js](savethefile/user/script.js) with both the expected origin and expected iframe source before changing task state. Keep game examples isolated unless the task explicitly targets one.
- Keep product copy and API behavior aligned: verify every advertised download, defusal, expiry, and resolved-link action against its actual endpoint and response fields.
- For visual fixes, check narrow mobile widths and touch input as well as desktop mouse input. Pay particular attention to fixed canvases, single-row controls, oversized game iframes, and content that can overflow its viewport.

## Focused QA Checklist
- Run `node --check server.js` after server edits. `npm test` is a placeholder and is expected to fail until a real suite exists.
- Start with `npm start`, then smoke-check `/`, `/api/health`, the affected page, and the shared connection monitor. Do not open HTML files directly because that bypasses server-side monitor injection.
- Exercise the changed workflow end to end with authenticated requests where applicable: registration/login, deploy, abort, expiry, recipient defusal, resolved links, and file-destroyer image/non-image flows.
- When debugging a browser failure, inspect the browser console and network response first, then review [server.log.txt](server.log.txt). Preserve the existing SQLite database and never expose `.save-the-file-data/`.

## Validation
- There is no real automated test suite yet; `npm test` is a placeholder that exits with status 1.
- For server changes, run `node --check server.js`, start with `npm start`, check `http://localhost:3000/` and `/api/health`, and exercise the affected API with an authenticated request where applicable.
- For browser changes, check the affected page in the browser and verify that the shared connection monitor still loads.
- Review [server.log.txt](server.log.txt) when diagnosing task creation, expiry, defusal, or request-routing issues.
- If a task touches a specific game folder, validate that folder's entry HTML and assets load cleanly in the browser.

## Reference Docs
- See [homepage/index.html](homepage/index.html), [auth/index.html](auth/index.html), [profile/index.html](profile/index.html), and [filedestroyer/index.html](filedestroyer/index.html) for first-party UI patterns.
- The Save the File workflow is split between [savethefile/host/index.html](savethefile/host/index.html) and [savethefile/user/index.html](savethefile/user/index.html); task behavior is controlled by the corresponding APIs in [server.js](server.js).
- Runtime state is stored in `.save-the-file-data/save-the-file.sqlite`; do not commit or serve that directory.
- See the per-project READMEs under [savethefile/games](savethefile/games) for game-specific behavior and setup notes.
