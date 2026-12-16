# CI container image

The GitHub Actions workflow in `.github/workflows/container.yml` type-checks and
builds the application, and uses Podman to build the container image for pull
requests and branch pushes without publishing it.

Pushes to `main` publish `ghcr.io/galihmive-mivein/mivein-be-bun-app` with
`main`, `latest`, and commit-SHA tags. Pushing a `v*` tag publishes matching
version and commit-SHA tags. The workflow uses `GITHUB_TOKEN`; no registry
secret is required.

Pull and run the published image with Podman:

```sh
podman pull ghcr.io/galihmive-mivein/mivein-be-bun-app:latest
podman run --rm -p 3000:3000 ghcr.io/galihmive-mivein/mivein-be-bun-app:latest
```

Keep the package visibility in GitHub Packages set to **Public** so
`nomad-driver-podman` on the homelab cluster can pull
`ghcr.io/galihmive-mivein/mivein-be-bun-app` without managing registry token
rotation on Nomad hosts. Newly published packages may otherwise default to
private.
