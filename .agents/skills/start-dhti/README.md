# Start DHTI Infrastructure Skill

This directory contains an AI agent skill for orchestrating DHTI infrastructure, elixirs, and conches using the DHTI CLI and Docker.

## Overview

The **start-dhti** skill orchestrates development environments for testing and prototyping GenAI healthcare applications. It installs and starts elixirs and conches produced by other DHTI skills.

**This skill does NOT create new elixirs or conches.** Use:

- `elixir-generator` skill for creating new elixirs
- `elixir-update` skill for modifying existing elixirs
- `conch-generator` skill for creating new conches
- `conch-update` skill for modifying existing conches
- `dhti-init` skill for initializing project structure

## Files

- **SKILL.md**: The main skill definition with detailed step-by-step instructions
- **examples/**: Directory containing complete workflow examples
  - **quick-start.md**: A simple example of starting a DHTI application
  - **e2e-sample.md**: End-to-end workflow example (canonical summary in `../dhti-init/WORKED_EXAMPLE.md`)

## How It Works

When an AI agent uses this skill, it will:

1. **Verify Prerequisites**:
   - Check Node.js, Docker, and dhti-cli are available
   - Verify Docker is running

2. **Determine Target Profile**:
   - OpenMRS conch (compose langserve + openmrs)
   - CDS Hooks elixir (compose langserve only)
   - Infrastructure only (requested modules)
   - Both elixir and conch (compose langserve + openmrs)

3. **Configure Docker Compose**:
   - Add required modules (langserve, openmrs, ollama, etc.)
   - Verify configuration

4. **Install Components**:
   - Install elixir from local directory (if applicable)
   - Install conch from local directory (if applicable)
   - Build Docker images

5. **Start Services**:
   - Launch all services with Docker Compose
   - Start application profile (OpenMRS or CDS Hooks)

6. **Verify Health**:
   - Check endpoints respond
   - Verify containers are healthy
   - Provide access URLs and credentials

## Usage

### Basic Invocation

```
Please use the start-dhti skill to install and start the DHTI infrastructure.
```

### With Specific Components

```
Use start-dhti to install the elixir from <path> and conch from <path>, then start the OpenMRS profile.
```

## Prerequisites

Users of this skill need:

- Node.js >= 18.0.0
- npm
- Docker and Docker Compose
- dhti-cli accessible via `npx dhti-cli`
- Sufficient disk space for Docker images (~5-10 GB)
- Project initialized with `dhti-init` skill (docker-compose.yml exists)

## Troubleshooting

Common issues:

1. **Docker containers fail to start**:
   - Check Docker is running: `docker ps`
   - Verify port availability (80, 8001, 8002, 8003, 9001, 8080)
   - Check Docker logs: `docker compose -f "$COMPOSE_FILE" logs <service-name>`

2. **Elixir installation fails**:
   - Verify the absolute path exists and is accessible
   - Ensure `pyproject.toml` exists
   - Ensure `src/dhti_elixir_<normalized-name>` exists

3. **Conch installation fails**:
   - Verify the absolute source path exists and is accessible
   - Verify `package.json` and the ESM package structure
   - Check whether `conch init` is more appropriate than `conch install`

4. **OpenMRS not accessible**:
   - Check frontend, backend, database, and gateway health
   - Verify `http://localhost/openmrs/spa/home`
   - Check Docker logs for relevant services

## Cleanup

To stop and remove all containers:

```bash
npx dhti-cli docker -f "$COMPOSE_FILE" -d
```

Restart with:

```bash
npx dhti-cli docker -f "$COMPOSE_FILE" -u
```
