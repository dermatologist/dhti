---
name: elixir-generator
description: >
  Generates new DHTI elixir projects with LangServe-based backend services. Guides agents through environment setup, project scaffolding, reference implementation study, and elixir functionality implementation for GenAI and FHIR integration.
license: Apache-2.0
compatibility: Requires Python 3.10+, Node.js >= 18, and Docker. Compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
---

# Generates new DHTI elixir projects

Creates LangServe-based backend services with FHIR integration for clinical decision support and AI-powered EMR chatbot functionalities.

## When to Activate

- **Trigger on:**
  - New elixir project creation from scratch
  - LangServe backend service generation needed
  - Clinical decision support service implementation
  - AI-powered EMR chatbot functionality development
  - User requests to create or generate a new elixir

## Inputs & Prerequisites

- **Required:**
  - Project initialized with docker-compose.yml and workspace directory available. If not use a subagent to use `dhti-init` skill first.
  - Verify that dhti-cli is installed and accessible (`npx dhti-cli --help`). If not use a subagent to use `dhti-init` skill first.
  - If the request is to modify an existing elixir, use the `elixir-update` skill instead of this one.
  - Clear user specification for the elixir functionality
  - Python 3.10+ installed (`python --version`)
  - Docker running (for development and testing)
  - Git and network access (for template cloning)
- **Optional:**
  - `uv` package manager (recommended for dependency management)
  - FHIR endpoint configuration (if FHIR integration needed)
  - CDS Hooks requirements (if CDS integration needed)
- **If missing:** Ask user for elixir name, functionality description, and FHIR/CDS requirements before proceeding.

## Workflow

Follow these steps in order:

1. **Read User Request:** Internalize the original user feature request to understand:
   - Clinical functionality needed
   - Whether FHIR integration is required
   - If CDS Hooks integration is needed and which hook type

2. **Choose Elixir Name:** Decide on a simple but unique name (e.g., glycemic, heart_rate, skin_tone).

3. **Verify Prerequisites:**
   - Check Python 3.10+ is installed
   - Verify Docker is running
   - Confirm `dhti-cli` is accessible (`npx dhti-cli --help` or `dhti-cli --version`)
   - For sandboxed environments, install locally:
     ```bash
     mkdir -p .npm-cache .npm-prefix
     npm config set cache="$(pwd)/.npm-cache"
     npm config set prefix="$(pwd)/.npm-prefix"
     npm install -D dhti-cli
     ```

4. **Scaffold Project:**
   - Dry-run first (recommended):
     ```bash
     npx dhti-cli elixir init -w workspace -n <<name>> --dry-run
     ```
   - Execute scaffolding:
     ```bash
     npx dhti-cli elixir init -w workspace -n <<name>>
     ```

5. **Adapt Starter Implementation:**
   - Rename package directory from `dhti_elixir_starter` to `dhti_elixir_<<name>>`
   - Replace "starter" with chosen name in:
     - Package directory name
     - `pyproject.toml` package name
     - Import statements
     - Module references

6. **Create TODO List:** Create `notes/todo.md` with detailed, actionable tasks covering:
   - Environment & setup
   - Chain design (inputs/outputs, internal steps, FHIR interactions)
   - Implementation tasks for chain.py and bootstrap.py
   - Dependency updates
   - Unit testing tasks
   - Documentation updates
   - Validation and final checks

7. **Study Reference Implementations:**
   - Use subagent to summarize [dhti-elixir repository](https://github.com/dermatologist/dhti-elixir/blob/develop/README.md) and available elixirs
   - Extract patterns from existing packages (e.g., simple_chat, agent_chat):
     - LangChain chain construction
     - Configuration and dependency injection
     - FHIR/external service integration
     - Logging, error handling conventions

8. ** Study base classes and utilities:**
   - Use subagent to summarize [dhti-elixir-base repository](https://github.com/dermatologist/dhti-elixir-base/blob/develop/README.md)
   - Review `dhti-elixir-base` for:
     - BaseChain class
     - FHIR search utilities
     - Logging and error handling patterns
     - Dependency injection setup
     - CDS Hooks integration patterns
     - DO NOT reimplement existing base classes; reuse them instead.

9. **Implement chain.py:**
   - Create `DhtiChain` class inheriting from `BaseChain`
   - Inject LLMs via DI: `di["main_llm"]` and `di["function_llm"]`
   - Implement `_call` method with input/output Pydantic schemas
   - Handle CDS request context if applicable
   - Implement timeout, retry, and no-result behavior
   - Avoid logging PHI or secrets

10. **Implement bootstrap.py:**
   - Configure dependency injection for the chain
   - Add default `FakeListLLM` for testing:
     ```python
     from langchain_community.llms.fake import FakeListLLM
     di["main_llm"] = FakeListLLM(responses=["I am a fake LLM", "I don't know"])
     di["function_llm"] = FakeListLLM(responses=["I am a fake LLM"])
     ```
   - Configure CDS Hooks only if needed (use appropriate hook type):
     ```python
     di["cds_hook_discovery"] = {
         "services": [{
             "id": "dhti-service",
             "hook": "order-select",  # or patient-view, medication-prescribe, etc.
             "title": "MyOrg Order Assistant",
             "description": "Provides suggestions and actions.",
             "prefetch": {
                 "patient": "Patient/{{context.patientId}}",
                 "draftOrders": "Bundle?patient={{context.patientId}}&status=draft",
             },
         }]
     }
     ```

11. **Add FHIR Integration (if needed):**
    - Use FHIR search utilities from `dhti-elixir-base`
    - Make configuration overridable via environment variables
    - Implement robust error handling
    - Ensure testability with mocks

12. **Update Dependencies:**
    - Add new packages to `pyproject.toml` only when necessary
    - Ensure version compatibility
    - Verify import paths are correct

13. **Write Unit Tests:**
    - Place tests in `tests/test_chain.py`
    - Mock LLM responses using `FakeListLLM`
    - Mock FHIR responses using fixtures or `unittest.mock`
    - Test edge cases: empty results, errors, timeouts
    - Run tests:
      ```bash
      uv sync --dev
      uv run pytest --cov=dhti_elixir_<<name>>
      ```

14. **Update README.md:**
    - Document purpose, functionality, and usage
    - Include configuration steps
    - List dependencies on other elixirs/services
    - Add command examples and test instructions

15. **Final Quality Pass:**
    - Verify code is idiomatic and consistent with reference style
    - Remove dead code, unused variables, debug prints
    - Ensure type hints are used appropriately
    - Confirm no PHI or secrets are logged
    - Validate chain runs end-to-end
    - Check all imports resolve
    - Ensure tests pass
    - Update TODO list with completed tasks

## Guardrails & Gotchas

- **Single Function Focus:** Each elixir should focus ONLY on a single function. Create multiple elixirs and orchestrate them if multiple functionalities are needed.
- **Reuse Existing Elixirs:** Check [available elixirs](https://github.com/dermatologist/dhti-elixir#available-elixirs) before creating new ones.
- **RAG Patterns:** Use Redis vector stores for RAG. Use Neo4j for complex graphs. Check `src/resources/docker-compose-master.yml` and call subagent with `dhti-init` skill for container setup if modifications are needed.
- **Clinical Safety:** For CDS elixirs, implement:
  - Input validation
  - Evidence/source attribution
  - Explicit uncertainty handling
  - Safe fallbacks
  - PHI minimization
  - Audit logging
  - Clear non-clinical/disclaimer policies
- **Strict Boundaries:** Work only in the generated elixir package directory unless explicitly instructed otherwise.
- **Security:** Never hardcode credentials, print environment secrets, or log PHI.

## Output Format

Return the result using this exact structure:

```markdown
### Summary

- **Status:** [Pass / Needs Changes]

### Details

1. **Elixir Name:** <<name>>
2. **Package Location:** workspace/dhti-elixir/packages/<<name>>/
3. **Implementation:**
   - chain.py: [Implemented / Needs Changes]
   - bootstrap.py: [Implemented / Needs Changes]
   - FHIR Integration: [Yes/No - Details]
   - CDS Hooks: [Yes/No - Hook Type]
4. **Tests:** [Passing / Failing / Not Written]
5. **Documentation:** [Complete / Needs Updates]
```

## Validation Checklist

Before finishing, verify:

- [ ] Elixir focuses on a single function
- [ ] Existing elixirs were checked for reuse opportunities
- [ ] chain.py implements DhtiChain with proper \_call method
- [ ] bootstrap.py configures DI with FakeListLLM defaults
- [ ] FHIR integration uses utilities from dhti-elixir-base (if needed)
- [ ] CDS Hooks configured with appropriate hook type (if needed)
- [ ] Unit tests written and passing
- [ ] README.md documents purpose, usage, and dependencies
- [ ] No PHI or secrets logged
- [ ] All imports resolve without errors
- [ ] Code follows reference implementation patterns
- [ ] TODO list updated with completed tasks
