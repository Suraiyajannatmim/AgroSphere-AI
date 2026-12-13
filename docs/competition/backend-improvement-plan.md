# AgroSphere decision quality and evidence plan

Baseline: deployment branch farmer-experience-upgrades at 8c27395. Preserve the current web experience and API contracts. Use synthetic data for all writes during verification.

1. Reproduce both audited buyer prompts in tests. Preserve transport and handling when a farmer rules out other costs. Use one decimal proceeds calculation for chat and the sale planner. Test quantity changes, missing inputs, mixed units and Bengali digits.
2. Route rain preparedness separately from irrigation. Use only the selected plot's applicable evidence. Label a simulation, state the forecast horizon, and fall back to an honest explanation when local evidence is missing. Keep superseded tasks in history.
3. Reduce unnecessary provider calls and personal data exposure. Bound provider failures. Exercise the real API with a local browser and demo data. Keep registration controls and existing account data unchanged.
4. Add a reproducible benchmark using synthetic examples. Record bilingual decision correctness, clarification, source attribution and local response time. Add a cost and pilot worksheet that uses measured inputs and distinguishes modeled scenarios from observed outcomes.
5. Run API, web unit, lint, type, production build and browser checks. Confirm the deployment still accepts login through its own UI. Record failures and limitations. Verify zero changes under apps/web/src and apps/web/public.

Release gates: no silently discarded costs, no winner with unresolved required costs, no simulated forecast presented as live, no active superseded rain row and no credentials or personal records in test output. The local checks cannot establish agricultural accuracy, a commercial partnership, adoption or production capacity.
