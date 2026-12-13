# Farmer decisions and field validation

## What changed for a farmer

On the English or Bangla demo farm, open Farmer chat. Ask “How should I prepare for rain?” or “বৃষ্টির আগে কী প্রস্তুতি নেব?” after opening the sample outlook. In the default scenario the chat should identify 114 mm over 48 hours as simulated and show the time window. It should give preparation steps without asking for irrigation inputs. Ask “আজকের কাজ” for this plot's most recent open tasks and the rain evidence. Replaced rain tasks stay in the owner's history with `include_superseded=true`.

A live farm needs consented coordinates and a fresh forecast to use saved live evidence. The preparation shortcut does not refresh the forecast. Open the rain outlook for a refresh. Missing, expired and failed evidence must never be quoted as current. Check official warnings independently.

The worked sale example uses A at ৳40/kg with a ৳100 trip and B at ৳45/kg with an ৳800 trip. Other charges are equal. Each balance is the rounded gross less the listed costs. It is money left from the sale before unlisted expenses, including cultivation costs.

| Saleable weight | A | B | Result |
|---|---:|---:|---|
| 90 kg after a shared 10% loss on 100 kg | ৳3,500 | ৳3,250 | A by ৳250 |
| 100 kg | ৳3,900 | ৳3,700 | A by ৳200 |
| 140 kg | ৳5,500 | ৳5,500 | Equal |
| 150 kg | ৳5,900 | ৳5,950 | B by ৳50 |

The difference in fixed costs is ৳700. B pays ৳5 more per kg, so the break-even weight is 700 ÷ 5 = 140 kg sold. When travel costs scale with weight this shortcut is suppressed. Keep saleable weights, per-kg bids, transport and handling explicit. The parser handles a limited vocabulary. Review each amount before acting. If loss rates differ, supply saleable weights and expenses for each option. These examples are independent of today's market board and do not create sale plans or orders.

## Repeatable local evidence

Run from the repository root with the API test dependencies installed.

```sh
python scripts/decision_benchmark.py
python -m unittest scripts.test_pilot_metrics
```

The benchmark exercises authenticated FastAPI endpoints in-process against a temporary SQLite database. It uses four separate demo accounts. Each submits twelve scripted questions. Assertions cover expected amounts or clarification, mode, a source and an action. Any request through the chat model or reference retrieval functions fails the run. Timings include chat API processing, omit login and forecast setup, and use nearest-rank percentiles. Repeats exercise consistency. These cases are regression examples seen during development. Separate, unseen questions from farmers and expert review are needed to evaluate generalization.

The masked fields cover common email, Bangladesh mobile and labeled ID patterns in text passed to the chat model. The normal local conversation is retained. Never enter sensitive details into a chat. Image and other external services are outside the scope of this change. The 12-second retry window is per provider operation and HTTP timeouts apply to individual phases. End-to-end latency can exceed 12 seconds.

## Field pilot and business test

Proposed payer: a cooperative that helps growers compare farm-gate buyers. The testable benefit is fewer wrong decisions or less staff time per comparison. Keep farmer access free during this study. Obtain agreement on a support limit and who would authorize renewal before claiming demand.

1. With consent, give each grower two equivalent tasks with different prices. Alternate which method comes first. Ask the participant to identify the higher net offer, explain what a simulated forecast means and identify a situation requiring an adviser. Decide what counts as help in advance.
2. Copy [the blank CSV](pilot-template.csv) outside the repository. Use one row per participant with an anonymous code such as G01. Use usual or app for first_method. Enter 1 for yes, 0 for no and an empty cell for unknown. Enter whole seconds. Leave the day-seven return blank until observed. Keep failed and incomplete attempts. Never commit participant records.
3. Check correctness against independently calculated balances. Compare unassisted completions against everyone enrolled, report missing answers, and compare times only among participants correct under both methods. A positive paired time difference indicates time saved. Disclose sample size and recruitment method.
4. For an overseas Bangladeshi agricultural reviewer, share synthetic prompts and de-identified totals only with consent. Record reviewer role, feedback date, disagreement, resulting change, revision and an independent retest. Record a collaboration only after this happens.

```sh
python scripts/pilot_metrics.py docs/competition/pilot-template.csv --fee 1000 --fixed 2500 --variable 300 --groups 4
```

The template starts with zero participants. All example cost inputs are hypothetical monthly BDT. Replace fee with a quoted amount per group, fixed with shared hosting and labor, and variable with per-group support, messaging, storage and model usage. At these assumptions each group contributes ৳700, four cover the fixed cost, and four leave ৳300. If the fee does not cover variable costs, the tool reports no sustainable break-even point. Validate prices, usage and renewal intent with a real payer before forecasting revenue.
