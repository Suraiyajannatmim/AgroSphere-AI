# AgroSphere farm and account updates

Integrated locally on 13 December 2026 in the improve-farmer-decisions branch of AgroSphere-live-fix, based on 312a3e5. No deployment, live message, production migration or payment was made.

## Where to try each change

Use the English routes below or replace `/en` with `/bn`.

| Feature | Where to go | What to check |
| --- | --- | --- |
| Rain | Farmer → Farms & plots → History & alerts, or Settings | Save a weather pin with consent. Check the last sign-in method, verify the contact if prompted and enable external alerts. See the worker section below. |
| Password recovery | Sign in → Forgot password? | Request and verify a code, confirm a new password, return to sign-in and use that password. |
| Location | `/en/farms` → Create a farm, or open an existing farm and expand its location editor | Choose Division, District, Upazila and Union by typing in either language. Enter an optional manual ward. Check the stored values after a reload. |
| Size | Farms & plots or AgroDoctor plot creation | Save 0.75 and 0.25 acre plots. Check the 1 acre Medium result, edit the second to 4.25 and check the 5 acre Large result. Delete only disposable test plots. |
| Plans | Farmers use Settings → Farmer Pro · Free → Manage subscription. Customers use Marketplace → Account → Manage subscription. | Compare the role-specific plans. Review a trial or a paid option. Saving a preference leaves trial dates and current access unchanged. |

The existing free Farmer Pro cash summary remains available at `/en/settings/subscription` for farmers. Joining and leaving the report is independent of trial dates and paid preferences. The farmer comparison lives at `/en/settings/subscription/plans`. Customers use `/en/settings/subscription` directly. Existing account roles, dashboard, navigation, branding, map and Field Watch notification links remain in place.

Farmers see their size before the first plan offer. **Maybe later** dismisses the offer. Creating a plot in the farm directory resumes the usual dashboard weather flow after dismissal. The selected farm alone supplies the detail cards, while the preview and saved total include all farms. Customers can go directly from their marketplace account to the comparison page. Admin accounts have no subscription. Dialogs support Escape and restore focus when the original control is still present.

## Start the app and migrate the database

Use the [project's local setup](../README.md) to install the existing dependencies. Run the Python commands with the project's virtual environment activated. The API, migration and worker read the repository-root private `.env`. Set the web API address in the web environment separately. Keep the same working directory for the API and the worker when using a relative SQLite path.

Back up an existing database and preserve its encryption key. Check the intended `DATABASE_URL` before applying the upgrade. Use a separate database and synthetic accounts for tests.

```powershell
# From the project root, API terminal
Set-Location apps/api
python -m alembic upgrade head
python -m alembic current
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
# From the project root, web terminal
Set-Location apps/web
$env:NEXT_PUBLIC_API_URL='http://127.0.0.1:8000/api/v1'
npm run dev
```

Open [localhost](http://localhost:3000/en) with `CORS_ORIGINS=http://localhost:3000` on the API. Use the matching origin if the hostname or port changes. For hosted builds, configure the real HTTPS API address before building the frontend.

Revision `0010` adds nullable `users.last_login_channel` and the indexed `contact_challenges` table. Downgrade retains these additive structures. Existing users, credentials, plots and farm IDs are preserved. A legacy user with no recorded channel must sign in with their contact. The existing owner-scoped records store farm area IDs, rain settings, daily checks, notifications and subscriptions. The size total is calculated on demand. No new client-provided classification or payment entitlement is trusted.

## Account and delivery configuration

Keep all provider credentials server-side. The API and worker need the same database, stable `SIGNUP_DATA_KEY`, delivery mode and provider values. A new installation can generate its own Fernet key once with the following command. Store it privately and retain it across restarts. Replacing an existing key can make encrypted signup data unreadable.

```powershell
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

For `HOSTING_TIER=vercel_demo`, enable password accounts explicitly with `ENABLE_HOSTED_ACCOUNTS=1` and the key. Check `GET /api/v1/auth/options` for signup and `GET /api/v1/auth/recovery/options` for each recovery channel. The latter reports configuration only. Hosted demo signup and login OTPs retain their existing restrictions. Use persistent PostgreSQL for hosted accounts and a worker connecting to that same database.

| Setting | Effect |
| --- | --- |
| `CONTACT_DELIVERY_MODE=off` | Default for recovery, rain verification and outbound rain messages. In-app rain checks can run independently. |
| `CONTACT_DELIVERY_MODE=local` | Test only. Create a private absolute directory outside the checkout and web root. Set `CONTACT_DELIVERY_DIR` to that path. The API or worker writes one plaintext test file per message. Use synthetic data only, restrict access and remove test files afterward. Local mode is disabled when `HOSTING_TIER`, `VERCEL` or `RENDER` is set. |
| `CONTACT_DELIVERY_MODE=live` | Enable only after configuring the destination channels and obtaining authorization. Missing channels remain unavailable. Existing signup OTP providers have separate settings. |
| Email | Set `SMTP_HOST`, `SMTP_TLS_MODE` (`ssl` or `starttls`), `SMTP_PORT` (typically 465 or 587), `SMTP_USERNAME`, `SMTP_PASSWORD` and `SMTP_FROM`. See [email setup](email-setup.md). `AUTH_EMAIL_PROVIDER=smtp` selects SMTP for existing email OTP flows. |
| SMS | Set `ENABLE_SMS_VERIFICATION=1`, `TWILIO_ACCOUNT_SID`, an authorized `TWILIO_FROM_NUMBER` and either `TWILIO_API_KEY_SID` with `TWILIO_API_KEY_SECRET` or `TWILIO_AUTH_TOKEN`. The API key pair takes priority. Transactional texts use [Twilio Messaging](https://www.twilio.com/docs/messaging/api/message-resource). A Verify service SID alone cannot send these messages. Keep `TWILIO_VERIFY_SERVICE_SID` for existing Verify flows. Confirm Bangladesh destination permissions, sender availability, costs and real delivery with the provider before rollout. |

Restart the API and worker after changes. The app accepts registered email addresses and Bangladesh mobile contacts. Browser recovery normalizes local 01 numbers and Bangla digits. The API expects +8801 followed by nine digits. The app gives the same request response for unknown and eligible contacts. Only eligible active farmer and customer password accounts receive a code. Recovery follows the [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) on generic responses, expiry and one-time credentials.

The server limits requests per destination and purpose to three in ten minutes, with a 60-second resend delay, five verification failures per challenge and additional process-level request throttling. A new code supersedes earlier codes and tickets for that contact and purpose. A verified code yields a one-use reset ticket within the original ten-minute window. The API stores keyed digests, separates test and live verification and uses the existing scrypt password hashing. Success revokes all sessions and outstanding contact challenges for that account. Recovery delivery runs after the request. If a configured provider fails, the generic response cannot confirm receipt. Check provider diagnostics without logging request bodies or credentials.

## Schedule rain checks

Run the worker in its own terminal or process after migrations. It reads the database independently of any open browser or active session.

```powershell
Set-Location apps/api
python -m app.rain_worker --once
```

Use either a persistent `python -m app.rain_worker` process (60 seconds between sweeps) or schedule the one-shot command every one to five minutes. A single daily call will miss retries. Use a host with persistent scheduling, network access to the forecast and configured providers, shared database access and process supervision. Deploying a web frontend alone does not start this process.

* `RAIN_CHECK_TIME=08:00` is the earliest daily check in Dhaka local time (UTC+06:00). The worker handles the next calendar day, midnight to midnight. It can catch up later on the same day.
* `RAIN_MIN_MM=1` means at least 1 mm across the next day. This configurable positive threshold is for rain notices. FloodCrop's heavier-rain risk bands serve a different purpose. The worker uses FloodCrop's Open-Meteo hourly precipitation in mm. No missing probabilities or amounts are synthesized.
* The worker requests a forecast only for an enabled farmer with a saved, consented point. It needs 24 complete distinct hours, live provenance and a fresh retrieval within the last hour. A successful dry check is remembered. Invalid, missing or simulated data produces no alert. Running the worker with actual consented pins can call Open-Meteo even in local message mode. Use the automated weather fixture for isolated tests.
* A deterministic notification ID covers the owner, farm, forecast date and rain type. The worker checks the location version, date, settings and channel before sending. In-app alerts default on. External delivery defaults off and requires explicit consent and verification of the latest sign-in contact. A phone login routes only to SMS, an email login only to email. Dual-contact users must verify the selected contact if ambiguous.
* Retryable checks and alert submissions have up to three attempts with 5 and 10 minute delays. A claim is stored before provider submission. Ambiguous submissions are left unconfirmed to avoid duplicate sends. An interrupted submission can remain awaiting confirmation and needs operator reconciliation. Provider acceptance does not establish receipt. Local outbox messages display as tests.

## Administrative data, acreage and plans

The bundled [Bangladesh Geocode snapshot](https://github.com/nuhil/bangladesh-geocode/tree/c4b950b5cd2a65d42d75b12f7fad459e12777df6) contains 8 divisions, 64 districts, 495 upazilas and 4,540 unions. `apps/api/app/bangladesh.json` keeps source IDs, parent IDs and English and Bangla names. The [MIT notice](../apps/api/app/bangladesh.LICENSE) is included. This community dataset can omit urban areas or recent changes. Retain IDs and validate parent links on future imports. No ward list, administrative polygons or inferred coordinates are provided. Optional manual wards accept integers 1–999 after union selection. This is a format check only. District-only records still work. Changes to the area clear the pin until the farmer selects it and reconfirms consent.

The server sums active plots once per owner across farms using decimal arithmetic. The client uses scaled integers to preview the replacement value on edit. Each plot must have a positive decimal area of at most 10,000 acres. Below 1 acre is Small, from 1 to below 5 is Medium and 5 or more is Large. An empty account has no class.

Edit localized titles and proposed benefits in [plans.json](../apps/api/app/plans.json). Monthly price keys are `PLAN_FARMER_STANDARD_BDT`, `PLAN_FARMER_PREMIUM_BDT`, `PLAN_CUSTOMER_STANDARD_BDT` and `PLAN_CUSTOMER_PREMIUM_BDT`. Blank values default to ৳49 for Standard and ৳99 for Premium per month for both roles. The trial costs ৳0. Invalid overrides display “Pricing coming soon.”

The account can explicitly start one 30-day trial. The server derives active or expired status from UTC timestamps. Plan preferences are separate. The Bangladesh preview illustrates 12 potential payment methods with the supplied logo sheet. SSLCOMMERZ is proposed only. Merchant verification and channel availability are unconfirmed. It collects no financial credentials and has no payment endpoint. It grants no paid access, changes no marketplace order and never auto-renews. Gateway onboarding, entitlements and renewal policy require separate approval and implementation.

## File map and verification

Local results on 13 December 2026

| Check | Result |
| --- | --- |
| Full API suite on isolated SQLite | 512 passed with four warnings. |
| Vitest | 115 passed across 12 files. |
| Chromium Playwright against a production build | 76 passed, including five new journeys and both existing free Farmer Pro tests. English desktop and Bangla mobile at 360 px were covered. |
| TypeScript and Next.js production build | Passed. |
| ESLint | Zero errors, eight warnings concerning navigation, images and the PostCSS export. |
| Migration and scheduler smoke checks | Fresh SQLite reached 0010. A simulated 0009 installation kept its user, district-only farm and free membership record across two upgrades. The one-shot worker exited successfully on an empty database. |
| Data integrity | All parent links resolved in the bundled snapshot. |

The API suite exercised the real forecast parser with synthetic hourly responses, controlled Dhaka-time cutoffs and explicit dry, stale, incomplete and simulated cases. It checked sign-out, authentication changes, consent, retries, owner isolation, recovery replay and expiry, decimal boundaries, edits, deletion and trial lifecycle. The browser suite used temporary data, a private test outbox and existing local crop models. No PostgreSQL migration, public deployment, real carrier or mailbox delivery, live forecast accuracy, persistent worker uptime or payment transaction was verified.

| Layer | Main files |
| --- | --- |
| Access and delivery | `apps/api/app/contact_codes.py`, `delivery.py`, `otp_auth.py`, `market_auth.py`, `market_privacy.py`, `db.py` and `apps/api/migrations/versions/0010_contact_challenges.py` |
| Farms, plans and alerts | `apps/api/app/main.py`, `schemas.py`, `areas.py`, `memberships.py`, `rain_alerts.py`, `rain_worker.py`, `plans.json` and the Bangladesh data and license |
| Screens | `apps/web/src/components/` contains the updated account, workspace, AgroDoctor, location and marketplace integration plus `contact-flow.tsx`, `rain-alerts.tsx`, `bd-area.tsx`, `farm-workspace.tsx`, `plot-size.tsx`, `subscription.tsx`, `feature-dialog.tsx` and scoped `features.css` |
| State and calculations | `apps/web/src/lib/session.tsx`, `types.ts`, `bd-area.ts` and `farm-size.ts` |
| Tests | `apps/api/tests/test_five_features.py`, `test_marketplace_migration.py`, `conftest.py`, `apps/web/tests/five-features.test.ts` and `apps/web/e2e/five-features.spec.ts`. The doctor, area and flood flows handle the new size popup before continuing with the existing navigation checks. |

### Repeat the local checks

Run these from the repository root in a clean shell with dependencies installed.

```powershell
Set-Location apps/api
python -m pytest -q
Set-Location ../web
npm run test
npm run typecheck
npm run lint
npm run build
```

The following optional procedure starts a **disposable test API** for the new browser tests. It creates synthetic accounts with legacy test registration and writes plaintext test messages into a private local folder. Use a test-only terminal with no service credentials or hosting flags. Stop the server after testing and clean up the test inbox. The application does not need legacy registration for normal use.

```powershell
# Test API terminal, from repository root with the Python environment active
Set-Location apps/api
$env:PYTHON_DOTENV_DISABLED='1'
$env:CORS_ORIGINS='http://127.0.0.1:31667'
$env:SIGNUP_DATA_KEY=python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
$env:AGRO_TEST_BOX=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('agro-outbox-'+[guid]::NewGuid()))).FullName
Write-Output $env:AGRO_TEST_BOX
python -c "import os,uvicorn; os.environ.pop('TEST_DATABASE_URL',None); import tests.conftest; os.environ.update(CONTACT_DELIVERY_MODE='local',CONTACT_DELIVERY_DIR=os.environ['AGRO_TEST_BOX']); uvicorn.run('app.main:app',host='127.0.0.1',port=18667)"
```

```powershell
# Test web terminal, from repository root
Set-Location apps/web
$env:NEXT_PUBLIC_API_URL='http://127.0.0.1:18667/api/v1'
npm run build
npm run start -- --port 31667
```

```powershell
# Browser test terminal, from repository root with Playwright Chromium installed
Set-Location apps/web
$env:PLAYWRIGHT_CHANNEL='chromium'
$env:PLAYWRIGHT_BASE_URL='http://127.0.0.1:31667'
$env:E2E_API_URL='http://127.0.0.1:18667/api/v1'
$env:AGRO_TEST_BOX=Read-Host 'Paste the private folder path printed by the test API'
npm run test:e2e -- e2e/five-features.spec.ts
```

For the complete browser suite, install the existing verified crop models following the README, set `MULTICROP_MODEL_DIR` in the test API **after** the test bootstrap and omit the spec argument. The isolated bootstrap disables external credentials and model paths. Browser tests use the local inbox, no real mail or SMS. The API tests control forecast timestamps and mock the weather, SMTP and Twilio transports.
