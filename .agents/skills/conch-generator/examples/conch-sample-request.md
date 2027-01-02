# Example: Glycemic Control Widget

Generate a conch named `esm-dhti-glycemic-advisor` that:

- Displays a patient's latest HbA1c and blood glucose observations.
- Uses synthetic observations and mocked DHTI responses in tests.
- Calls the `glycemic_advisor` elixir through `useDhti`.
- Defaults to `http://localhost:8001/langserve/glycemic_advisor/cds-services/dhti-service`.
- Mounts in the patient chart conditions tab or a nearby patient-chart conditions slot verified from `routes.json` and `notes/slots.md`.
- Implements loading, empty, error, and uncertain-result states.
- Never displays real patient data outside an explicitly authorized local test environment.
