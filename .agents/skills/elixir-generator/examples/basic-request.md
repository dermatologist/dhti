# Example: glycemic-advisor elixir

Generate an elixir named `glycemic-advisor` that:

- Retrieves diabetes observations for the patient in context from FHIR.
- Reads the latest HbA1c and blood glucose observations.
- Applies explicitly cited glycemic-control guidance and clearly marks uncertainty.
- Produces non-diagnostic, clinician-reviewable recommendations using an injectable LLM.
- Uses synthetic patient fixtures and `FakeListLLM` in tests.
- Exposes no CDS Hook unless the request explicitly includes CDS Hook behavior.

The normalized route slug is `glycemic_advisor`. The package directory and module must both use names that agree with `pyproject.toml` and the UV source entry.
