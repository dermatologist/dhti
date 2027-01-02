---
name: conch-generator
description: >
  Generate a new DHTI conch (OpenMRS ESM microfrontend), package, route, lifecycle export, DHTI configuration, or patient-context UI. Use for new conches only; use conch-update for an existing package.
license: Apache-2.0
compatibility: Requires Node.js >= 18.0.0, npm, and Docker. Compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
---

# Generates new DHTI conch (OpenMRS ESM microfrontend) projects

Creates OpenMRS ESM microfrontends with GenAI integration for patient-context-aware UI components and clinical decision support interfaces.

Use [the canonical worked example](../dhti-init/WORKED_EXAMPLE.md) for the complete install, Docker build, runtime bootstrap, OpenMRS, and browser-validation sequence.

## When to Activate

- **Trigger on:**
  - New conch project creation from scratch
  - OpenMRS ESM microfrontend generation needed
  - GenAI-powered UI component implementation
  - Patient-context-aware interface development
  - User requests to create or generate a new conch

- **Do NOT use when:**
  - Creating or modifying an elixir (backend GenAI service) - use `elixir-generator` skill instead
  - Modifying an existing conch - use `conch-update` skill if available

## Inputs & Prerequisites

- **Required:**
  - Project initialized with a writable workspace and Compose file. Follow [PREFLIGHT.md](../dhti-init/PREFLIGHT.md); use `dhti-init` first if missing.
  - Verify that dhti-cli is installed and accessible (`npx --no-install dhti-cli --help`). If not, use a subagent with `dhti-init` skill first.
  - Clear user specification for the conch functionality
  - Node.js >= 18.0.0 installed (`node --version`)
  - npm package manager available
  - Docker running (for development and testing)
  - Git and network access (for template cloning)
- **Optional:**
  - Corepack and Yarn (used by generated monorepo)
  - DHTI service route or service name (for GenAI integration)
  - OpenMRS mounting context requirements (patient chart, visit workspace, etc.)
- **If missing:** Ask user for conch name, functionality description, and DHTI service requirements before proceeding.

## Workflow

Follow these steps in order:

1. **Read User Request:** Internalize the original user feature request to understand:
   - Clinical functionality needed
   - UI components, extensions, workflows, and pages required
   - DHTI service route or service name to be used
   - OpenMRS mounting context (patient chart, visit workspace, form workspace, etc.)

2. **Choose Conch Name:** Decide on a simple but unique feature slug (e.g., glycemic, heart-rate, skin-tone).

3. **Verify Prerequisites:**
   - Check Node.js >= 18.0.0 is installed
   - Verify npm is available
   - Confirm `dhti-cli` is accessible (`npx --no-install dhti-cli --help` or `dhti-cli --version`)
   - For sandboxed environments, install locally:
     ```bash
     npm_config_cache="$NPM_CONFIG_CACHE" npm install -D dhti-cli
     ```

4. **Scaffold Project:**
   - Dry-run first (recommended):
     ```bash
     npx --no-install dhti-cli conch init -w "$WORKDIR" -n esm-dhti-<<name>> --dry-run
     ```
   - Execute scaffolding:
     ```bash
     npx --no-install dhti-cli conch init -w "$WORKDIR" -n esm-dhti-<<name>>
     ```
   - This creates:
     - `workspace/openmrs-esm-dhti/` — the monorepo root
     - `workspace/openmrs-esm-dhti/packages/esm-dhti-<<name>>/` — your conch package

5. **Adapt Generated Code:**
   - Navigate to `workspace/openmrs-esm-dhti/packages/esm-dhti-<<name>>/`
   - Update `package.json`: Change `name` to `@openmrs/esm-<<name>>`
   - Update `src/index.ts`:
     - Set `moduleName` to `@openmrs/esm-<<name>>`
     - Set `featureName` to `dhti-<<name>>`
     - Rename lifecycle export from `glycemic` to your feature slug
     - Update import paths to match renamed component
   - Rename component files:
     - `glycemic.component.tsx` → `<<name>>.component.tsx`
     - `glycemic.scss` → `<<name>>.scss`
   - Update `src/translations/en.json` with feature's translation keys

6. **Create TODO List:** Create `notes/todo.md` with detailed, actionable tasks covering:
   - Environment & setup
   - UI component design (extensions, workflows, pages)
   - Implementation tasks for components and hooks
   - Dependency updates
   - Unit testing tasks
   - Documentation updates
   - Validation and final checks

7. **Study Reference Implementations:**
   - Review the generated `esm-starter-app` template in the monorepo
   - Extract patterns from the template:
     - Lifecycle exports (getSyncLifecycle, getAsyncLifecycle)
     - Configuration schema setup
     - Route and extension definitions
     - Hook usage patterns (useDhti, usePatient, etc.)

8. **Configure DHTI Integration:**
   - Update `src/config-schema.ts` with DHTI service route:
     - If user provides full URL: use directly
     - If user provides a route name: normalize hyphens to underscores and construct `http://localhost:8001/langserve/<route-slug>/cds-services/dhti-service`
     - If no service specified: use template default
   - Example:
     ```typescript
     dhtiRoute: {
       _type: Type.String,
       _default: 'http://localhost:8001/langserve/glycemic/cds-services/dhti-service',
       _description: 'Route for the DHTI GenAI Service',
     }
     ```

9. **Implement Components:**
   - Create main component in `<<name>>.component.tsx`
   - Implement loading, error, and empty states
   - Integrate `useDhti` hook from `src/hooks/useDhti.ts`:

     ```tsx
     import {useDhti} from './hooks/useDhti'

     const MyComponent = () => {
       const {submitMessage, loading, error} = useDhti()
       // Handle CDSHookCard responses
     }
     ```

   - Handle patient context (verify props/hooks availability):
     - Direct props: `patientUuid`, `encounterUuid`, `visitUuid`
     - Framework hooks: `usePatient()`, `useEncounter()`, `useVisit()`

10. **Configure Routes and Extensions:**
    - Update `src/routes.json` with extension definitions
    - Reference lifecycle exports by name in `component` field
    - Set appropriate `slot` for rendering location
    - Read `notes/slots.md` in monorepo root for available slots

11. **Update Dependencies:**
    - Add new packages to `package.json` only when necessary
    - Ensure version compatibility with OpenMRS framework
    - Verify import paths are correct

12. **Write Unit Tests:**
    - Place tests in appropriate test directory
    - Use synthetic patient data and mocked network responses
    - Test component rendering, hook interactions, and error states
    - Run tests:
      ```bash
      cd workspace/openmrs-esm-dhti
      yarn install
      yarn test
      ```

13. **Update README.md:**
    - Document purpose, functionality, and usage
    - Include setup instructions
    - List dependencies on elixirs/services
    - Add command examples and test instructions

14. **Final Quality Pass:**
    - Verify TypeScript compilation succeeds with no errors
    - Check all lifecycle exports are registered in `routes.json`
    - Confirm configuration schema has reasonable defaults
    - Ensure naming is consistent across all files
    - Remove unused imports, variables, or commented code
    - Validate no real PHI or credentials in code/tests
    - Run application to test all features
    - Ensure tests pass
    - Update TODO list with completed tasks

## Guardrails & Gotchas

- **DO NOT** create or modify elixirs (backend services) — use `elixir-generator` skill instead
- **DO NOT** include real patient data or credentials in code or tests
- **DO NOT** assume framework hooks are available — always verify against package dependencies
- **DO NOT** skip the dry-run step when scaffolding — it prevents accidental overwrites
- **DO NOT** use `install` command for new development — use `init` for monorepo workflow
- **DO** verify Node.js >= 18.0.0 before starting
- **DO** ensure dhti-cli is accessible before scaffolding
- **DO** use `--sources` flag for monorepo development
- **DO** keep all config parameters optional with reasonable defaults
- **DO** implement loading, error, and empty states in all components
- **DO** use synthetic data and mocked responses in tests
- **DO** verify TypeScript compilation succeeds before completion
- **DO** check that all lifecycle exports are registered in `routes.json`
- **DO** use the local `useDhti` hook from `src/hooks/useDhti.ts`, not the shared monorepo version
- **DO** follow naming conventions consistently across all files
- **DO** update TODO list with completed tasks

## Output Format

After completing the conch generation, provide a structured summary:

````markdown
## Conch Generation Complete

### Project Details

- **Name:** esm-dhti-<<name>>
- **Package:** @openmrs/esm-<<name>>
- **Location:** workspace/openmrs-esm-dhti/packages/esm-dhti-<<name>>/

### Files Created/Modified

- `package.json` — Updated with package name and metadata
- `src/index.ts` — Module entry point with lifecycle exports
- `src/routes.json` — Route and extension definitions
- `src/config-schema.ts` — Configuration schema with DHTI route
- `src/<<name>>.component.tsx` — Main component implementation
- `src/<<name>>.scss` — Component styles
- `src/hooks/useDhti.ts` — DHTI service hook (from template)
- `src/translations/en.json` — Translation keys
- `notes/todo.md` — Detailed TODO list
- `README.md` — Package documentation

### DHTI Integration

- **Service Route:** <<configured route>>
- **Hook:** useDhti from src/hooks/useDhti.ts
- **Patient Context:** <<direct props or framework hooks>>

### Testing

- **Test Framework:** <<Jest or similar>>
- **Test Commands:**
  ```bash
  cd workspace/openmrs-esm-dhti
  yarn install
  yarn test
  ```
````

### Running Locally

```bash
dhti-cli conch start --local workspace/openmrs-esm-dhti --sources 'packages/esm-dhti-<<name>>'
```

### Next Steps

1. Review TODO list in `notes/todo.md`
2. Implement remaining features
3. Add unit tests
4. Test with full DHTI infrastructure using `start-dhti` skill

### Dependencies

- Requires: <<list any elixirs or services>>
- OpenMRS mounting context: <<patient chart, visit workspace, etc.>>

```

## Validation Checklist

Before marking the task complete, verify:

- [ ] Node.js >= 18.0.0 is installed and accessible
- [ ] dhti-cli is accessible (`npx --no-install dhti-cli --help` succeeds)
- [ ] Project scaffolded with `dhti-cli conch init` command
- [ ] Package name updated to `@openmrs/esm-<<name>>` in `package.json`
- [ ] Module name and feature name set correctly in `src/index.ts`
- [ ] Lifecycle export renamed to match feature slug
- [ ] Component files renamed from `glycemic` to `<<name>>`
- [ ] DHTI route configured in `src/config-schema.ts`
- [ ] Main component implements loading, error, and empty states
- [ ] `useDhti` hook integrated for GenAI service calls
- [ ] Patient context handling implemented (props or hooks)
- [ ] Extensions/routes registered in `src/routes.json`
- [ ] Translation keys updated in `src/translations/en.json`
- [ ] TODO list created in `notes/todo.md`
- [ ] README.md updated with purpose and setup instructions
- [ ] TypeScript compilation succeeds with no errors
- [ ] Tests written with synthetic data (no real PHI)
- [ ] Tests pass successfully
- [ ] No unused imports, variables, or commented code
- [ ] Naming consistent across all files
- [ ] Configuration defaults are reasonable and documented
- [ ] Application runs locally without errors
```
