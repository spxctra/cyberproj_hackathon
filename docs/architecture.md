# Architecture boundary

The prototype has two decision layers:

1. **Rules engine (auditable plain code):** closed taxonomy validation, urgency, required fields, mock jurisdiction routing, case transitions, SLA, and escalation eligibility.
2. **AI services (bounded interpretation):** triage suggestion, evidence extraction, complaint preview, stage explanation, and closed-knowledge-base rights rendering.

AI suggestions are stored separately from citizen-confirmed fields and system decisions. An AI failure falls back to manual entry or approved deterministic text. AI cannot file, route, change urgency, change a case state, or invent a right.

The triage demo uses Subrouter's OpenAI-compatible Chat Completions transport at `SUBROUTER_BASE_URL` (default `https://api.43-161-200-52.sslip.io`) with the configured `OPENAI_MODEL` (the demo is prepared for the user's GPT-5.6 Luna account). The server reads `SUBROUTER_API_KEY` and constructs the `Authorization: Bearer ...` header server-side; it never exposes the key to the browser. The legacy `OPENAI_API_KEY` variable is accepted as a fallback. If credentials, transport, or model output fail, the route returns a visibly labelled deterministic fallback. The API key belongs in local environment configuration and is never committed.

The optional DigiLocker screen is a synthetic identity-continuity step. It shows only masked Aadhaar/PAN endings for the demo profile; no real DigiLocker connection or government identity verification occurs. Production should request minimum necessary attributes and must not treat identity continuity as proof that an incident is truthful.

All government, banking, identity, OTP, payment, evidence, case storage, and delivery integrations are mocked.
