# DHTI Skills Improvement Summary

Here are the mistakes and issues encountered during this task that should inform improvements to the DHTI skills:

## 1. **Path Configuration Issues**

### Problem

- `dhti-cli` hardcodes paths to `/home/beapen/dhti` and `/home/runner/dhti`
- These paths are often read-only in sandboxed environments
- No clear documentation on using `-f` (file) and `-w` (workdir) flags

### Improvement Needed

- **start-dhti skill**: Add explicit guidance on using `-f` and `-w` flags when home directory is read-only
- **elixir-generator skill**: Document the workdir flag requirement for elixir installation
- Add a prerequisite check that verifies path writability before proceeding

## 2. **Template Cloning Failures**

### Problem

- `degit` tool fails with EROFS errors when npm cache is in read-only home directory
- No fallback mechanism documented for cloning templates

### Improvement Needed

- **elixir-generator skill**: Add alternative cloning method (git clone) when degit fails
- Document the `npm_config_cache` environment variable workaround
- Include a pre-check for npm cache writability

## 3. **Package Naming Inconsistency**

### Problem

- Package name in `pyproject.toml` (`dhti-elixir-glycemic-advisor`) didn't match dependency reference (`glycemic-advisor`)
- Caused Docker build failures with cryptic error messages

### Improvement Needed

- **elixir-generator skill**: Add validation step to ensure package names match in:
  - `pyproject.toml` name field
  - Dependency references
  - Directory names
- Add automated consistency checks before Docker build

## 4. **Docker Build Context**

### Problem

- Elixir package wasn't copied to image before `uv sync` ran
- Had to manually modify Dockerfile to copy package before dependency installation

### Improvement Needed

- **elixir-generator skill**: Document the Dockerfile structure requirements
- **start-dhti skill**: Add pre-build validation that elixir packages are in correct location
- Consider generating a proper Dockerfile that handles local package sources

## 5. **CDS Hooks Discovery Key Naming**

### Problem

- Key naming convention unclear: `dhti_elixir_glycemic_advisor_cds_hook_discovery` vs `glycemic_advisor_cds_hook_discovery`
- The `add_services` function uses `elixir_name + "_cds_hook_discovery"` where elixir_name is the last path segment
- Required multiple iterations to discover the correct key

### Improvement Needed

- **elixir-generator skill**: Document the exact CDS hooks discovery key format: `{path_segment}_cds_hook_discovery`
- Add example showing the key must match the LangServe path segment (e.g., `glycemic_advisor` not `dhti_elixir_glycemic_advisor`)
- Include this in the bootstrap.py template

## 6. **Bootstrap Configuration Order**

### Problem

- Elixir bootstrap runs before main bootstrap
- Main bootstrap can override elixir-specific CDS hooks configuration
- Unclear which bootstrap takes precedence

### Improvement Needed

- **elixir-generator skill**: Document bootstrap order and override behavior
- Recommend configuring CDS hooks in main `app/bootstrap.py` rather than elixir-specific bootstrap
- Or document how to prevent override conflicts

## 7. **Development Workflow Inefficiency**

### Problem

- Had to rebuild Docker image for every small change
- Dev sync mode (`elixir dev`) wasn't used effectively
- Manual file copying to container was needed repeatedly

### Improvement Needed

- **start-dhti skill**: Emphasize using `elixir dev` command for iterative development
- Document when to use dev sync vs full rebuild
- Add troubleshooting section for dev sync issues

## 8. **Error Message Clarity**

### Problem

- Docker build errors: "Distribution not found at: file:///app/glycemic-advisor"
- npm errors: EROFS messages without clear resolution
- No guidance on interpreting these errors

### Improvement Needed

- Add common error troubleshooting section to both skills
- Include expected error patterns and their solutions
- Add pre-flight checks that catch issues before they cause failures

## 9. **FHIR Endpoint Configuration**

### Problem

- Default FHIR endpoint in bootstrap.py was `http://backend:8080/openmrs/ws/fhir2/R4`
- User requested `https://hapi.fhir.org/baseR4` but this wasn't propagated correctly
- Had to manually update configuration

### Improvement Needed

- **elixir-generator skill**: Allow FHIR endpoint to be specified during scaffolding
- Document how to override FHIR endpoint via environment variables
- Add validation that FHIR endpoint is accessible

## 10. **Documentation Gaps**

### Problem

- No clear documentation on:
  - How CDS hooks discovery keys are constructed
  - How bootstrap.py files interact
  - How to debug CDS hooks not appearing
  - How to test elixir chains locally

### Improvement Needed

- Add comprehensive troubleshooting section
- Include debugging checklist for common issues
- Provide examples of working configurations
- Document the complete data flow from CDS request to response

## Recommended Skill Updates

### For `elixir-generator` skill:

1. Add package naming validation step
2. Include CDS hooks key naming convention documentation
3. Add FHIR endpoint configuration guidance
4. Document bootstrap.py structure and override behavior
5. Add troubleshooting section for common errors

### For `start-dhti` skill:

1. Add path configuration guidance for sandboxed environments
2. Document `-f` and `-w` flag usage
3. Add dev sync workflow emphasis
4. Include pre-flight checks for path writability
5. Add Docker build troubleshooting guide

### For both skills:

1. Add error message interpretation guide
2. Include validation checklist before each major step
3. Add examples of successful configurations
4. Document the complete end-to-end flow with diagrams
5. Keep package paths tied to resolved preflight variables rather than `workspace/dhti-elixir/packages/<name>/`
6. Add static, CLI-fixture, and disposable end-to-end validation criteria; document evidence rather than inferring success from launch output alone
