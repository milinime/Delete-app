# Delete-app

## Docker

Docker Compose runs the app as a non-root user with a read-only container filesystem. SQLite data and logs are stored in named Docker volumes, not in the project directory.

```sh
docker compose up -d --build
```

Open `http://localhost:3000`. The default port binding is localhost-only. To expose it beyond the laptop, put an authenticated HTTPS reverse proxy in front of it and change the port binding deliberately.

The reserved zrok public URL is `https://deleteapp.share.zrok.io`. Once Docker access is configured for your user, start both the container and the public share with:

```sh
./start-public.sh
```

If Docker reports permission denied for `/var/run/docker.sock`, run this one-time setup as an administrator, then start a new login session:

```sh
sudo groupadd docker 2>/dev/null || true
sudo usermod -aG docker "$USER"
```

The script starts zrok on the host and proxies only to the Docker-published localhost port. It does not expose the Docker socket or mount the host filesystem.

Useful commands:

```sh
docker compose ps
docker compose logs -f app
docker compose down
```

The container improves isolation but is not a complete security boundary. Keep Docker updated, use strong account passwords, do not mount the Docker socket or the host filesystem, and avoid enabling the public tunnel unless it is needed.

## Direct Node.js + zrok

The reserved direct Node.js URL is `https://theultimatum2026.shares.zrok.io`. This mode does not use Docker:

```sh
./start-node-public.sh
```

It starts `node server.js` locally and forwards `http://127.0.0.1:3000` through zrok. Stop it with `Ctrl+C`. Unlike the Docker mode, the Node process can access the project directory and its local `.save-the-file-data` files, so use Docker when stronger isolation matters.

The zrok tunnel itself does not continuously download a large payload. Its data usage is approximately the bytes sent by visitors plus responses from the app. The connection monitor is the exception: each open page downloads about 64 KB and uploads about 32 KB every 5 seconds, roughly 1.6 GB per day per continuously open page. Disable or reduce that monitor interval if bandwidth matters.

## Cloudflare Quick Tunnel

Cloudflare Quick Tunnels are an alternative to zrok. They provide a temporary `trycloudflare.com` URL and do not require a Cloudflare account or domain:

```sh
./start-cloudflare-public.sh
```

The current URL is written to `cloudflare.txt`. It changes when the tunnel restarts. A permanent Cloudflare hostname requires a Cloudflare-managed domain and an authenticated named tunnel.

Feedback submissions are stored as private JSON files under `feedback/` using the authenticated username and timestamp in each filename. Passwords are never collected or stored. For password recovery, use the account recovery process rather than feedback; the current app has no password-reset flow yet.
