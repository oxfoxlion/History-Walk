# History Walk — generated deployment branch

This branch is built and tested by GitHub Actions from `main`. The associated source commit is recorded in `DEPLOY_SOURCE.json`. Do not edit this branch manually; make changes on main.

On the VM, use this branch (with the existing read-only Git SSH deploy key). The project contains only prebuilt static `dist/`, a static Nginx Dockerfile, Compose, Nginx settings and this deployment documentation. No npm, Node.js, Blender, GHCR login, separate artifact, or PAT is required.

```bash
git pull --ff-only
docker compose up -d --build
curl -fsS http://127.0.0.1:8080/healthz
```

The Docker build only copies the already-compiled files into the official nginx:alpine image; first use may download that base image. A successful health request returns `ok`. Exactly one host port, `127.0.0.1:8080`, is mapped by default for your existing Nginx reverse proxy. To change the host port use `HISTORY_WALK_PORT=8081 docker compose up -d --build`. Keep loopback binding unless you deliberately need to expose the container directly.

The game credits are included in `dist/credits.html` and associated asset credit files.
