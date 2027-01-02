---
name: conch-update
description: |
  Fix or enhance an existing DHTI conch by updating its component, lifecycle export, route, configuration, DHTI hook, translations, tests, or Docker build. Use for OpenMRS ESM package changes only.
license: Apache-2.0
compatibility: Requires Node.js >= 18.0.0, npm, and Docker. Compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
---

# Updates existing DHTI conch (OpenMRS ESM microfrontend) projects

Modifies existing OpenMRS ESM microfrontends with new features, bug fixes, or enhancements while preserving existing functionality and maintaining GenAI integration.

Before rebuilding or restarting, use [the canonical worked example](../dhti-init/WORKED_EXAMPLE.md) to preserve the exact conch route, source path, Docker image, and validation sequence.

## When to Activate

- **Trigger on:**
  - Modifying an existing conch project
  - Adding new features to an existing conch
  - Fixing bugs in an existing conch
  - Updating component UI or behavior
  - Enhancing GenAI integration in an existing conch
  - User requests to update, modify, or enhance an existing conch

- **Do NOT use when:**
  - Creating a new conch from scratch — use `conch-generator` skill instead
  - Creating or modifying an elixir (backend service) — use `elixir-generator` or `elixir-update` skill instead
  - The conch package doesn't exist — suggest using `conch-generator` first

## Inputs & Prerequisites

- **Required:**
  - Existing conch package in a resolved writable workdir, typically `<WORKDIR>/openmrs-esm-dhti/packages/esm-dhti-<<name>>/`
  - Apply [PREFLIGHT.md](../dhti-init/PREFLIGHT.md) before any command that resolves or starts a conch workspace
  - Clear specification of changes needed (feature addition, bug fix, enhancement)
  - Node.js >= 18.0.0 installed (`node --version`)
  - npm package manager available
  - Docker running (for testing with full infrastructure)
- **Optional:**
  - Corepack and Yarn (used by monorepo)
  - Access to DHTI service for testing GenAI integration
  - OpenMRS instance running (for integration testing)
- **If missing:**
  - If conch doesn't exist, ask user to create it first using `conch-generator` skill
  - If changes are unclear, ask for detailed requirements before proceeding
  - If work is outside the conch package directory, ask for permission before proceeding

## Workflow

Follow these steps in order:

1. **Locate Existing Conch:**
   - Identify the conch package location (typically `workspace/openmrs-esm-dhti/packages/esm-dhti-<<name>>/`)
   - Verify the package exists and is properly structured
   - If work is requested outside this directory, ask for permission before proceeding

2. **Understand Existing Code:**
   - Read `package.json` to understand dependencies and package name
   - Review `src/index.ts` for module configuration and lifecycle exports
   - Examine `src/routes.json` for current extensions and routes
   - Study existing components in `src/` directory
   - Check `src/config-schema.ts` for current DHTI route configuration
   - Review `notes/todo.md` and `notes/plan.md` for existing plans

3. **Analyze Required Changes:**
   - Internalize the user's change request
   - Identify which files need modification
   - Determine impact on existing functionality
   - Plan for backward compatibility
   - Document the change scope in `notes/todo.md`

4. **Update TODO List:**
   - Add new tasks to `notes/todo.md` with clear, actionable items
   - Mark tasks as in-progress as you work on them
   - Include testing and validation tasks

5. **Implement Changes:**
   - Modify components in `src/<<name>>.component.tsx` or create new components
   - Update lifecycle exports in `src/index.ts` if adding new extensions
   - Modify `src/routes.json` for new routes or extensions
   - Update `src/config-schema.ts` if configuration changes are needed
   - Modify `src/hooks/useDhti.ts` if GenAI integration needs updates
   - Update translations in `src/translations/en.json`
   - **Preserve existing functionality** — do not break working features

6. **Handle Dependencies:**
   - Add new packages to `package.json` only when necessary
   - Ensure version compatibility with OpenMRS framework
   - Run `yarn install` or `npm install` after dependency changes
   - Verify import paths are correct

7. **Update GenAI Integration (if needed):**
   - Modify `useDhti` hook usage in components
   - Update DHTI route configuration if service endpoint changed
   - Test CDS Hook request/response handling
   - Verify patient context is passed correctly

8. **Handle Patient Context:**
   - Verify patient/encounter/visit props are handled correctly
   - Update component to use framework hooks if needed
   - Test in different mounting contexts (patient chart, visit workspace, etc.)

9. **Write or Update Tests:**
   - Add tests for new functionality
   - Update existing tests if behavior changed
   - Use synthetic patient data and mocked responses
   - Test component rendering, hook interactions, and error states
   - Run tests:
     ```bash
     cd workspace/openmrs-esm-dhti
     yarn install
     yarn test
     ```

10. **Update Documentation:**
    - Modify `README.md` to reflect new functionality
    - Update inline code comments for complex logic
    - Document any new configuration options
    - Update `notes/plan.md` with implementation details

11. **Verify TypeScript Compilation:**

    ```bash
    cd workspace/openmrs-esm-dhti
    yarn build
    ```

    - Ensure no TypeScript errors
    - Fix any type issues before proceeding

12. **Test Locally:**
    - Start the development server:
      ```bash
      dhti-cli conch start --local workspace/openmrs-esm-dhti --sources 'packages/esm-dhti-<<name>>'
      ```
    - Verify changes work as expected
    - Test in OpenMRS if available
    - Check for console errors or warnings

13. **Test with Full Infrastructure (optional but recommended):**
    - Use `start-dhti` skill to orchestrate full DHTI environment
    - Test GenAI integration with actual elixir service
    - Verify end-to-end functionality

14. **Final Quality Pass:**
    - Review code for unused imports, variables, or commented code
    - Ensure consistent styling and conventions
    - Verify naming is consistent across all files
    - Check that configuration defaults are reasonable
    - Ensure tests pass
    - Update TODO list with completed tasks
    - Remove any demo values or placeholder text

## Guardrails & Gotchas

- **DO NOT** create new conch packages — use `conch-generator` skill instead
- **DO NOT** modify elixirs (backend services) — use `elixir-update` skill instead
- **DO NOT** break existing functionality — preserve working features
- **DO NOT** include real patient data or credentials in code or tests
- **DO NOT** assume framework hooks are available — verify against package dependencies
- **DO NOT** skip testing — always verify changes work correctly
- **DO** work within the existing conch package directory
- **DO** ask for permission before modifying files outside the package
- **DO** preserve backward compatibility when possible
- **DO** update TODO list as you work
- **DO** test changes locally before marking complete
- **DO** verify TypeScript compilation succeeds
- **DO** use synthetic data and mocked responses in tests
- **DO** update documentation to reflect changes
- **DO** check that all lifecycle exports are still registered in `routes.json`
- **DO** ensure configuration schema remains valid after changes

## Output Format

After completing the conch update, provide a structured summary:

````markdown
## Conch Update Complete

### Project Details

- **Name:** esm-dhti-<<name>>
- **Package:** @openmrs/esm-<<name>>
- **Location:** workspace/openmrs-esm-dhti/packages/esm-dhti-<<name>>/

### Changes Made

- **Files Modified:**
  - `src/<<file1>>` — <<description>>
  - `src/<<file2>>` — <<description>>
  - `src/routes.json` — <<description>>
- **Files Created:**
  - `src/<<new-file>>` — <<description>>
- **Dependencies Added:**
  - `<<package-name>>` — <<version>>

### Functionality Added/Modified

- <<Description of new or changed features>>
- <<Bug fixes applied>>
- <<Enhancements made>>

### Testing

- **Tests Added/Updated:** <<list test files>>
- **Test Results:** All tests pass
- **Test Commands:**
  ```bash
  cd workspace/openmrs-esm-dhti
  yarn test
  ```
````

### Validation

- TypeScript compilation: ✅ Success
- Tests: ✅ Passing
- Local testing: ✅ Verified
- Documentation: ✅ Updated

### Running Locally

```bash
dhti-cli conch start --local workspace/openmrs-esm-dhti --sources 'packages/esm-dhti-<<name>>'
```

### Next Steps

1. Test with full DHTI infrastructure using `start-dhti` skill
2. Deploy to staging environment if available
3. Monitor for any runtime issues
4. Update version in package.json if releasing

### Breaking Changes

- <<List any breaking changes or "None">>

### Dependencies

- Requires: <<list any elixirs or services>>
- OpenMRS mounting context: <<patient chart, visit workspace, etc.>>

```

## Validation Checklist

Before marking the task complete, verify:

- [ ] Existing conch package located and verified
- [ ] Existing codebase understood (package.json, index.ts, routes.json reviewed)
- [ ] Change requirements clearly understood
- [ ] TODO list updated with new tasks
- [ ] Changes implemented without breaking existing functionality
- [ ] New components or modifications follow existing patterns
- [ ] GenAI integration updated if needed (useDhti hook, config)
- [ ] Patient context handling verified
- [ ] Dependencies updated and installed
- [ ] Tests written or updated for changes
- [ ] Tests pass successfully
- [ ] TypeScript compilation succeeds with no errors
- [ ] All lifecycle exports registered in routes.json
- [ ] Configuration schema remains valid
- [ ] README.md updated to reflect changes
- [ ] Inline comments added for complex logic
- [ ] Code reviewed for unused imports, variables, or commented code
- [ ] Naming consistent across all files
- [ ] Changes tested locally
- [ ] TODO list updated with completed tasks
- [ ] No real PHI or credentials in code/tests
```
