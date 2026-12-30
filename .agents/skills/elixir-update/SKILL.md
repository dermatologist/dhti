---
name: elixir-update
description: >
  Update an existing DHTI elixir's chain, bootstrap, dependencies, CDS Hooks, FHIR configuration, tests, or Docker package behavior. Use for elixir source fixes and rebuild decisions.
license: Apache-2.0
compatibility: Requires Python 3.10+, Node.js >= 18, and Docker. Compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
---

# Updates existing DHTI elixir projects

Modifies existing LangServe-based backend services with new features, bug fixes, or enhancements while maintaining compatibility with the DHTI ecosystem.

## When to Activate

- **Trigger on:**
  - User requests to modify, update, or enhance an existing elixir
  - Bug fixes needed in an existing elixir
  - Adding new features to an existing elixir
  - Refactoring or improving existing elixir code
  - Updating elixir dependencies or configurations

- **Do NOT use when:**
  - Creating a new elixir from scratch (use `elixir-generator` skill instead)
  - Elixir doesn't exist (ask user or call `elixir-generator` skill)

## Inputs & Prerequisites

- **Required:**
  - Project initialized with a writable workspace and Compose file. Follow [PREFLIGHT.md](../dhti-init/PREFLIGHT.md); use `dhti-init` first if missing.
  - Verify that dhti-cli is installed and accessible (`npx --no-install dhti-cli --help`). If not, use a subagent with `dhti-init` skill first.
  - Existing elixir name and location (`workspace/dhti-elixir/packages/<<name>>/`)
  - Clear user specification for the changes or updates needed
  - Python 3.10+ installed (`python --version`)
  - Docker running (for testing changes)

- **Optional:**
  - `uv` package manager (recommended for dependency management)
  - Specific test cases for new functionality
  - FHIR endpoint configuration (if FHIR changes needed)
  - CDS Hooks requirements (if CDS changes needed)

- **If missing:** Ask user for elixir name, current location, and detailed description of changes before proceeding.

- **Permission Required:** If work needs to be done outside `workspace/dhti-elixir/packages/<<name>>/`, explicitly ask user for permission before proceeding.

## Workflow

Follow these steps in order:

1. **Verify Elixir Exists:**
   - Check if `workspace/dhti-elixir/packages/<<name>>/` exists
   - If NOT found:
     - Ask user if they want to create it using `elixir-generator` skill
     - OR clarify the correct elixir name/location
   - If found, proceed to next step

2. **Read User Request:** Internalize the change request to understand:
   - What functionality is being added/modified/removed
   - Which files will be affected (chain.py, bootstrap.py, tests, etc.)
   - Whether FHIR/CDS changes are needed
   - Any new dependencies required

3. **Explore Existing Code:**
   - Read current `chain.py` to understand existing implementation
   - Read current `bootstrap.py` to understand configuration
   - Review existing tests in `tests/`
   - Check `pyproject.toml` for current dependencies
   - Read `README.md` for context

4. **Create Change Plan:** Create or update `notes/todo.md` with:
   - Specific changes to be made
   - Files to be modified
   - New tests needed
   - Documentation updates required
   - Potential breaking changes or risks

5. **Implement Changes:**
   - **chain.py:** Modify existing `DhtiChain` class or add new methods
   - **bootstrap.py:** Update dependency injection or configuration
   - **New dependencies:** Add to `pyproject.toml` only when necessary
   - **Helper files:** Create additional files only if absolutely needed (ask permission)

6. **Update or Add Tests:**
   - Modify existing tests in `tests/test_chain.py` if behavior changed
   - Add new tests for new functionality
   - Mock LLM responses using `FakeListLLM`
   - Mock FHIR responses using fixtures or `unittest.mock`
   - Test edge cases and error conditions

7. **Run Tests:**

   ```bash
   cd workspace/dhti-elixir/packages/<<name>>
   uv sync --dev
   uv run pytest --cov=dhti_elixir_<route-slug>
   ```

8. **Update Documentation:**
   - Update `README.md` with new functionality
   - Document any new configuration options
   - Update usage examples if needed
   - Note any breaking changes

9. **Final Quality Pass:**
   - Verify code follows existing patterns and style
   - Remove debug prints or temporary code
   - Ensure type hints are consistent
   - Confirm no PHI or secrets are logged
   - Check all imports resolve
   - Ensure all tests pass
   - Update TODO list with completed changes

## Guardrails & Gotchas

- **Scope Boundary:** Work ONLY within the resolved elixir package and runtime paths unless explicitly permitted by the user.
- **Naming:** Route names and DI keys use the normalized underscore slug: `<route>_cds_hook_discovery`; distribution and module names are separate values.
- **Bootstrap precedence:** Package bootstrap runs before shared `app/bootstrap.py`, so shared bootstrap may overwrite FHIR, LLM, prompt, and discovery values.
- **Update mode:** Source-only changes use `elixir dev`; `pyproject.toml`, dependencies, Dockerfile, or layout changes require image rebuild.
- **Elixir Must Exist:** Verify elixir exists before attempting modifications. If not, use `elixir-generator` skill.
- **Preserve Existing Functionality:** Ensure changes don't break existing features. Run all tests.
- **Single Responsibility:** If changes are too large or complex, suggest splitting into multiple elixirs.
- **Reuse Base Classes:** Use utilities from `dhti-elixir-base`. DO NOT reimplement existing base functionality.
- **Clinical Safety:** For CDS elixirs, maintain:
  - Input validation
  - Evidence/source attribution
  - Explicit uncertainty handling
  - Safe fallbacks
  - PHI minimization
  - Audit logging
  - Clear non-clinical/disclaimer policies
- **Security:** Never hardcode credentials, print environment secrets, or log PHI.
- **Backward Compatibility:** When possible, maintain backward compatibility with existing APIs.

## Output Format

Return the result using this exact structure:

```markdown
### Summary

- **Status:** [Pass / Needs Changes]

### Details

1. **Elixir Name:** <<name>>
2. **Package Location:** workspace/dhti-elixir/packages/<<name>>/
3. **Changes Made:**
   - chain.py: [Modified / Unchanged] - [Brief description]
   - bootstrap.py: [Modified / Unchanged] - [Brief description]
   - Tests: [Updated / Added / Unchanged]
   - Dependencies: [Added / Unchanged]
4. **Tests:** [Passing / Failing / Needs Updates]
5. **Documentation:** [Updated / Needs Updates]
6. **Breaking Changes:** [None / List changes]
```

## Validation Checklist

Before finishing, verify:

- [ ] Elixir exists at expected location
- [ ] User request fully understood and implemented
- [ ] Changes confined to package directory (or permission obtained)
- [ ] Existing functionality preserved (no regressions)
- [ ] chain.py follows existing patterns and style
- [ ] bootstrap.py configuration updated correctly (if needed)
- [ ] All tests passing (existing and new)
- [ ] New functionality adequately tested
- [ ] README.md updated with changes
- [ ] No PHI or secrets logged
- [ ] All imports resolve without errors
- [ ] Code style consistent with existing codebase
- [ ] TODO list updated with completed changes
- [ ] Breaking changes documented (if any)
