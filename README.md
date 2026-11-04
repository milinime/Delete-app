# Delete-app

## Render deployment

This repository is configured as a Render Node web service in `render.yaml`.

1. Create a new Render Blueprint from the repository.
2. Deploy the `delete-app` service.
3. Keep the attached persistent disk enabled. SQLite data, encrypted uploads, logs, and feedback are stored under `/var/data`.

Render supplies `PORT` at runtime. The server uses that value and exposes `/api/health` for the service health check. Set `PUBLIC_BASE_URL` only when generated links need to use a custom public hostname; otherwise the request host is used.

For local development:

```sh
npm ci
npm start
```

Open `http://localhost:3000`. Runtime data is kept in `.save-the-file-data/`, and local logs are written to `server.log.txt`.

Feedback submissions are stored as private JSON files under `feedback/` using the authenticated username and timestamp in each filename. Passwords are never collected or stored.
