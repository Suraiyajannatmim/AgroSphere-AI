# Harvest planning and screening evidence

Prepared 13 December 2026 for review against deployment commit `8c27395`. The branch includes the earlier buyer fixes. It leaves the web application source and public assets unchanged. No schema migration, secret, additional paid API or UI control is required for these changes.

## Verify the new answers

Use a demo farm or disposable staging account. Open the harvest planner and save 100 kg ready for sale, a ৳42/kg offer with ৳300 transport, and suitable storage with a hypothetical future price of ৳50/kg, 10% quantity loss and ৳400 total later costs. Open Farmer Chat on that same plot and try each question separately.

- Should I sell now or wait?
- এখন বিক্রি করব নাকি অপেক্ষা করব?
- ekhon bikri korbo naki wait korbo?

| Saved assumption | Calculation | Expected result |
|---|---|---:|
| Immediate net | 100 × 42 − 300 | ৳3,900 |
| Later net | 90 × 50 − 400 | ৳4,100 |
| Hypothetical difference | 4,100 − 3,900 | ৳200 |
| Later price needed to cover the immediate net | (3,900 + 400) ÷ 90, rounded up to the next poisha | ৳47.78/kg |
| Maximum loss at the assumed later price | 100 × (5,000 − 4,300) ÷ 5,000, rounded down to two decimals | 14.00% |

The calculation accounts for the costs entered. It estimates no future price, disease severity, flood damage or income gain. Negative or incomplete scenarios do not trigger an order. The assistant asks for missing inputs when it cannot compare options. Deleting the plan or changing crops should remove its figures from new answers. Saved chat history retains the earlier conversation.

The brief uses only owned records for the selected plot. It checks the crop on the saved plan and photo assessment, distinguishes simulated rain from consented current outlooks, and reports a screening as inconclusive when the classifier abstains. The calculation runs locally on the API. It does not transmit these saved plan details, images, coordinates or notes to a chat provider.

Field Watch reports its last check separately from the latest usable image for the current boundary. A worker check older than 48 hours is overdue. An image older than seven days or preceding sowing cannot count as recent. These are operational defaults based on the daily check and weekly report schedule. They are configurable in code and have no claim to field validation. A cloud error and a stale image are different conditions. The existing worker must be running to retrieve new imagery.

## Local crop model audit

The screening audit used the local PlantVillage classifier `plantvillage-d33601185b32` through the same preprocessing, quality checks, rejection thresholds and alternate view logic used for local leaf screening. It made no cloud inference requests. Model weights and images stay outside the commit.

| Input | Images | Labeled | Declined | Interpretation |
|---|---:|---:|---:|---|
| Public trial archive, manifest test split | 452 | 441 | 11 | All 441 labels matched the manifest. Coverage was 97.57%. |
| Potato stress archive, supported categories | 100 | 0 | 100 | 90 crop mismatches and 10 low scores. Accuracy among named outputs is undefined. |
| Potato stress archive, other categories | 200 | 0 | 200 | 198 crop mismatches and 2 low scores. This does not establish rejection of arbitrary images. |

The test split contained 452 distinct file hashes and 452 distinct group IDs. Neither overlapped the other splits in this archive. The local model is a pretrained PlantVillage model. Its original training data may overlap these images. The 10-bin expected calibration error among the 441 named outputs was 0.005 on this set. This excludes all abstentions and cannot justify a probability claim on field photos.

The separate potato check used the first 50 sorted files per folder across six folders. Healthy and Fungal Late Blight were the supported labels. Files may be augmented or correlated and labels come from folders. Treat this as a stress test. The complete loss of coverage on the supported sample is a reason to retain the refusal to name a disease, investigate the image distribution and obtain an independent grower dataset. Do not lower thresholds on this sample or promote an unpublished research model from these results.

Cloud-bound images now pass quality checks first. Small, dark, overexposed and low-detail images receive retake guidance. An unusable second view leaves the saved original intact. Cloud prompts and response recovery use test doubles in automated checks. Local photo quality checks alone cannot identify every unrelated object.

### Reproduce the audit

Run from the repository root with the API and CPU model dependencies installed. Use trusted, locally authorized copies of the original archives. The model directory contains the plantvillage and rice subdirectories.

```sh
python scripts/screening_audit.py MODEL_DIR agrodoctor-public-trial-v2.zip --stress-zip d5b3fzpw3g-1.zip
python scripts/decision_benchmark.py
python scripts/decision_load.py
```

| Local input | SHA-256 |
|---|---|
| PlantVillage model.pt | `337516c2a39a268aa2082c9af5619c1dbf9d94a630d03eef08b67340e3b93cdb` |
| Public leaf trial archive | `9d68af7020ef2be799b68b399c72ea63dd8f71f9186928fd1fbf27cb6d2305db` |
| Potato stress archive | `2eae260d370738a70842fcc027b49e1a1cf1df8528b0e75b179bf4220a86a6c7` |

## Reliability and recovery

One local run used a separate demo account per worker against an isolated FastAPI and SQLite test instance. The script checks exact amounts, repeats each write with the same ID and verifies that a different account cannot read the conversation. All 26 users passed. Timings cover the first chat submission, excluding login, retry and ownership checks.

| Simultaneous users | Verified | Median in ms | 95th percentile in ms |
|---:|---:|---:|---:|
| 1 | 1 | 58.84 | 58.84 |
| 5 | 5 | 255.37 | 339.30 |
| 20 | 20 | 609.84 | 1037.89 |

This is one short in-process burst per size. It excludes network and cloud startup time and cannot predict production capacity. The weather cache now lets different locations fetch concurrently while overlapping requests for the same provider and location share successful responses. A deterministic test verifies this without external traffic. Hosted chat and the plot outlook share the existing cloud weather fallback configuration.

Slow requests of at least two seconds and server errors generate route-template warnings with a request ID and duration. The new warning omits user data and raw paths. The Server-Timing response header measures API handling through response creation. The offline notebook browser test exercises loss of connectivity, rejection of an incorrect passphrase and recovery with the right one. The SQLite drill copies and restores a disposable database, checks foreign keys, reloads the saved plan and chat, and checks a separate photo copy by hash.

## Owner release checks

1. Review the cumulative branch against `Suraiyajannatmim/AgroSphere-AI` on `farmer-experience-upgrades`. Merge only when ready. The earlier session-startup UI branch remains separate.
2. Check that Render tracks the intended branch and deploy the API revision. Preserve the existing database, private media settings, signup encryption key and model configuration.
3. Verify the running revision and readiness. Check an English and Bangla sign-in and retry the scenario above on a demo farm. Verify that missing storage prevents an unsupported comparison. Check model availability before an image test.
4. Verify the Field Watch worker schedule, availability of an authorized field boundary, real forecast provider response and backup restoration into a separate staging project. None of these hosted checks were performed here.
5. Record genuine pilot outcomes with the [pilot protocol](decision-evidence.md). Report independent agronomist review, user outcomes, partner commitments and overseas contributions only when collected with consent.
