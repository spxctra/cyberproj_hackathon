# Citizen Cyber Support

Desktop-first responsive hackathon prototype for a simpler National Cyber Crime Reporting Portal journey focused on financial cyber fraud.

## Run

```powershell
pnpm install
pnpm demo
```

Open `http://localhost:3000`. `pnpm demo` runs the built production server so Next.js development overlays and extension-triggered hydration diagnostics cannot appear during judging. Use `pnpm dev` only when actively developing.

For AI configuration, copy `.env.example` to the deployment's environment settings and set `SUBROUTER_API_KEY`, `SUBROUTER_BASE_URL`, and `OPENAI_MODEL`. The key is read only by the server route; do not put it in `NEXT_PUBLIC_*`, frontend code, or a static site.

## What works

- Plain-language incident description with no prefilled scenario; the citizen's own message drives classification and extraction.
- Visible AI-assisted triage surface: the citizen narrative is sent to the configured Subrouter Chat Completions endpoint, then validated against the closed taxonomy. A reviewed deterministic fallback is shown when credentials, transport, or model output are unavailable.
- Optional mock DigiLocker checkpoint with masked synthetic identity values; it never connects to DigiLocker or verifies a real person.
- Synthetic evidence preview and extracted transaction details.
- Deterministic mock routing, acknowledgment, case timeline, stage explanation, and explicit escalation path.
- Desktop workspace at 1440px with responsive collapse for smaller viewports.

## What is mocked

Identity, OTP, evidence upload, transaction data, banks, payment providers, 1930 delivery, NCRP/police routing, case storage, status changes, and escalation delivery. No report is sent anywhere. See `docs/architecture.md`, `mock-data/README.md`, and `docs/submission/demo-credentials.md`.

## Architecture

`packages/rules-engine` is plain deterministic code for taxonomy, required fields, validation, transitions, and escalation. AI is an advisory interpretation layer; it cannot change those decisions.
