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

Set the package visibility in GitHub Packages if it should be publicly
pullable; newly published packages may otherwise be private.
