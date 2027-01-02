# DHTI Writable-Workspace Preflight

Run this preflight before any elixir scaffold, install, build, or Compose operation. After resolving values, use [WORKED_EXAMPLE.md](WORKED_EXAMPLE.md) for the canonical install, customization, build, run, verification, and cleanup sequence.

## Resolve paths

Set and report these values once, using absolute paths:

```text
WORKDIR=<writable project workdir>
COMPOSE_FILE=<WORKDIR>/docker-compose.yml
ELIXIR_TEMPLATE=<WORKDIR>/dhti-elixir
ELIXIR_ROOT=<WORKDIR>/elixir
ELIXIR_SOURCE=<ELIXIR_TEMPLATE>/packages/<package-dir>
DOCKER_CONFIG=<WORKDIR>/.docker-tmp
NPM_CONFIG_CACHE=<WORKDIR>/.npm-cache
ROUTE_SLUG=<hyphenated route name with hyphens replaced by underscores>
```

Do not mix the default `~/dhti` workspace with a custom workspace in the same workflow.

## Verify environment

```bash
mkdir -p "$WORKDIR" "$DOCKER_CONFIG" "$NPM_CONFIG_CACHE"
test -w "$WORKDIR" && test -w "$DOCKER_CONFIG" && test -w "$NPM_CONFIG_CACHE"
python --version
uv --version
docker --version
docker compose version
docker ps
git --version
npm_config_cache="$NPM_CONFIG_CACHE" npx --no-install dhti-cli --help
```

Python must be 3.10 or newer. Docker must be reachable. Stop and report missing prerequisites instead of falling back to implicit home-directory paths.

## Verify operation paths

- Elixir operations: pass `-w "$WORKDIR"`.
- Compose operations: pass `-f "$COMPOSE_FILE"`.
- Docker operations: pass `-f "$COMPOSE_FILE"`; for elixir builds, use `"$ELIXIR_ROOT"` as the positional build context.
- A LangServe workflow requires `langserve` in `$COMPOSE_FILE`.
- Every mutating command must be dry-run before execution.

## npm and template fallback

If a scoped `npm_config_cache` is required:

```bash
npm_config_cache="$NPM_CONFIG_CACHE" npm install -D dhti-cli
npm_config_cache="$NPM_CONFIG_CACHE" npx --no-install dhti-cli --help
```

If `npx degit` fails, verify Git access and retry with the scoped npm cache. If degit remains unavailable, clone directly and remove `.git` only if the template expects an isolated copy:

```bash
git clone --depth 1 https://github.com/dermatologist/dhti-elixir.git "$ELIXIR_TEMPLATE"
rm -rf "$ELIXIR_TEMPLATE/.git"
```

## Completion check

Before proceeding, confirm:

- `WORKDIR`, `COMPOSE_FILE`, `ELIXIR_TEMPLATE`, `ELIXIR_ROOT`, `ELIXIR_SOURCE`, `DOCKER_CONFIG`, and `NPM_CONFIG_CACHE` are explicit absolute paths.
- The workspace and cache/config directories are writable.
- Docker and required package tooling are available.
- The Compose file has the required services for the selected profile.
