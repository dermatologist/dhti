# DHTI Worked Example: Install, Customize, Build, and Run

This is the canonical end-to-end example for DHTI agents. Adapt names and paths, but preserve the order and validation gates.

## Scenario

Build and run the simple-chat elixir with the chatbot conch in OpenMRS.

Source values:

```text
WORKDIR=/absolute/writable/project
COMPOSE_FILE=$WORKDIR/docker-compose.yml
ELIXIR_NAME=dhti-elixir-schat
ELIXIR_ROUTE=dhti_elixir_schat
ELIXIR_SUBDIR=packages/simple_chat
CONCH_NAME=esm-chatbot-agent
CONCH_SOURCE=packages/esm-chatbot-agent
DOCKER_IMAGE=example-account/genai-test:1.0
```

Names are separate concepts:

- `ELIXIR_NAME` is the package/install name and may contain hyphens.
- `ELIXIR_ROUTE` is the runtime route and replaces hyphens with underscores.
- `CONCH_NAME` is the ESM package name and may contain hyphens.
- `ELIXIR_SUBDIR` and `CONCH_SOURCE` are paths inside their template repositories.

## 1. Pre-build installation

Run from the DHTI CLI repository or the project where the CLI should be linked:

```bash
mkdir -p "$WORKDIR" "$WORKDIR/.npm-cache" "$WORKDIR/.docker-tmp"
export NPM_CONFIG_CACHE="$WORKDIR/.npm-cache"
export DOCKER_CONFIG="$WORKDIR/.docker-tmp"

npm install
npm run build
npm link
npm_config_cache="$NPM_CONFIG_CACHE" dhti-cli --version
node --version
uv --version
docker --version
docker compose version
docker ps
```

Stop if Node.js is below 18, Docker is unreachable, or `dhti-cli --version` fails.

## 2. Configure Compose

Dry-run and execute explicitly against the resolved Compose file:

```bash
dhti-cli compose add -f "$COMPOSE_FILE" -m langserve -m openmrs --dry-run
dhti-cli compose add -f "$COMPOSE_FILE" -m langserve -m openmrs

docker compose -f "$COMPOSE_FILE" config
dhti-cli compose read -f "$COMPOSE_FILE"
```

Do not use `compose reset` for a custom workspace. A reset is destructive and is only appropriate when the user explicitly requests it.

## 3. Install the elixir

```bash
dhti-cli elixir install \
  -w "$WORKDIR" \
  -g https://github.com/dermatologist/dhti-elixir.git \
  -n "$ELIXIR_NAME" \
  -s "$ELIXIR_SUBDIR" --dry-run

dhti-cli elixir install \
  -w "$WORKDIR" \
  -g https://github.com/dermatologist/dhti-elixir.git \
  -n "$ELIXIR_NAME" \
  -s "$ELIXIR_SUBDIR"
```

The package is normally under:

```text
$WORKDIR/dhti-elixir/packages/simple_chat
```

Verify the package before building:

```bash
test -f "$WORKDIR/dhti-elixir/packages/simple_chat/pyproject.toml"
grep -R "dhti_elixir_schat" \
  "$WORKDIR/dhti-elixir/packages/simple_chat/pyproject.toml" \
  "$WORKDIR/dhti-elixir/app/server.py"
```

## 4. Customize before or after installation

Customization means changing source, chain behavior, dependencies, CDS Hooks, FHIR configuration, or OpenMRS configuration.

- Edit `chain.py` for inputs, outputs, retrieval, and LLM calls.
- Edit package `bootstrap.py` for dependency injection, discovery, LLM defaults, and package defaults.
- Use `FakeListLLM` for deterministic tests.
- Add CDS Hook discovery only under `<route-slug>_cds_hook_discovery`.
- Read FHIR endpoints from Compose/container environment and do not hardcode secrets.
- Update the package `README.md`, tests, and TODO list.
- Use synthetic patient data only.

Runtime precedence matters: package bootstrap and the shared LangServe bootstrap both exist. The shared `app/bootstrap.py` can overwrite package values after package initialization. Verify the final runtime values; do not report success from source inspection alone.

## 5. Build and start

```bash
DOCKER_CONFIG="$DOCKER_CONFIG" dhti-cli docker \
  -f "$COMPOSE_FILE" \
  -n "$DOCKER_IMAGE" \
  -t elixir \
  "$WORKDIR/dhti-elixir" --dry-run

DOCKER_CONFIG="$DOCKER_CONFIG" dhti-cli docker \
  -f "$COMPOSE_FILE" \
  -n "$DOCKER_IMAGE" \
  -t elixir \
  "$WORKDIR/dhti-elixir"

DOCKER_CONFIG="$DOCKER_CONFIG" dhti-cli docker \
  -f "$COMPOSE_FILE" -u --dry-run

DOCKER_CONFIG="$DOCKER_CONFIG" dhti-cli docker \
  -f "$COMPOSE_FILE" -u

curl --fail --retry 30 --retry-delay 2 http://localhost:8001/docs
curl --fail --retry 30 --retry-delay 2 \
  "http://localhost:8001/langserve/${ELIXIR_ROUTE}/cds-services"
```

The build positional path must be `$WORKDIR/dhti-elixir`, not the individual package directory.

## 6. Apply runtime bootstrap

Retrieve or copy `bootstrap.py` explicitly:

```bash
# Copy a local bootstrap into the running LangServe container
DOCKER_CONFIG="$DOCKER_CONFIG" dhti-cli docker \
  -f "$COMPOSE_FILE" bootstrap -f "$WORKDIR/bootstrap.py"

# Or retrieve the container bootstrap for inspection/editing
DOCKER_CONFIG="$DOCKER_CONFIG" dhti-cli docker \
  -f "$COMPOSE_FILE" bootstrap -f "$WORKDIR/bootstrap.py" --dry-run
```

After editing, copy it again and verify the discovery endpoint and container environment.

## 7. Start the CDS Hooks sandbox

```bash
dhti-cli elixir start \
  -w "$WORKDIR" \
  -n "$ELIXIR_NAME" \
  -f https://hapi.fhir.org/baseR4
```

Capture the `Application link` URL printed by the command. The sandbox is an application URL, not the final endpoint shown inside the sandbox UI.

## 8. Install and start the conch

```bash
dhti-cli conch install \
  -w "$WORKDIR" \
  -g dermatologist/openmrs-esm-dhti \
  -n "$CONCH_NAME" \
  -s "$CONCH_SOURCE" --dry-run

dhti-cli conch install \
  -w "$WORKDIR" \
  -g dermatologist/openmrs-esm-dhti \
  -n "$CONCH_NAME" \
  -s "$CONCH_SOURCE"

dhti-cli conch start \
  -w "$WORKDIR" \
  -n "$CONCH_NAME" \
  -s "$CONCH_SOURCE"
```

OpenMRS validation:

```text
http://localhost/openmrs/spa/home
admin / Admin123
```

Configure the conch route in OpenMRS Implementer Tools when needed:

```json
{
  "@openmrs/esm-chatbot-agent": {
    "dhtiRoute": "http://localhost:8001/langserve/dhti_elixir_schat/cds-services/dhti-service"
  }
}
```

## 9. Change and rebuild rules

- Python source module: use `elixir dev` for source-only changes.
- Package bootstrap only: copy it to the container and restart.
- `pyproject.toml`, dependencies, Dockerfile, package layout, or package source copy: rebuild the elixir image.
- Conch source: rebuild or restart the conch development process according to the current CLI command; there is no conch dev command.
- Shared Compose configuration: update with `compose env` or edit the Compose file, then recreate the containers.

## 10. Completion gates

A run is complete only when:

- `docker compose ... ps` shows the required services running or healthy.
- LangServe `/docs` returns successfully.
- CDS Hooks discovery returns at the normalized route.
- The FHIR value is consistent in Compose, the container environment, package/shared DI, and a non-sensitive metadata request.
- OpenMRS login works if that profile is requested.
- Conch browser validation finds the extension and synthetic test data without console errors.
- Tests, build, and lint have been run.
- No credentials or real PHI appear in logs or fixtures.

## 11. Cleanup

Stop containers only after the user confirms or cleanup is already requested:

```bash
dhti-cli docker -f "$COMPOSE_FILE" -d
```

Do not remove work directories or Docker images without explicit approval.
