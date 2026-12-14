# ZYNTRIX | AgroSphere AI

**One connected farming workspace — from field to market.**

AgroSphere AI is a bilingual agricultural decision-support platform designed for Bangladesh. It brings crop health screening, weather preparedness, soil and water management, farm records, and market decisions into a single workspace.

[**Launch live demo**](https://zyntrix-agrosphere.vercel.app) · [English](https://zyntrix-agrosphere.vercel.app/en) · [বাংলা](https://zyntrix-agrosphere.vercel.app/bn) · [API documentation](https://agrosphere-ai-backend.onrender.com/docs)

## The problem

Farmers often need to combine scattered information about crop symptoms, weather, soil conditions, input requirements and selling prices. That makes it harder to make timely, informed decisions, particularly when access to expert advice or reliable connectivity is limited.

## Our solution

AgroSphere connects these workflows around saved farms and plots. Farmers can screen a crop, review weather risks, plan field activities, compare selling options and keep records in English or Bangla. The platform distinguishes forecasts, mapped estimates, user measurements and AI suggestions rather than treating them as interchangeable evidence.

## Try the demo

1. Open the [live application](https://zyntrix-agrosphere.vercel.app).
2. Choose English or Bangla and sign in or create an account.
3. Open a saved farm and plot; select a weather location and consent to its use.
4. Try crop screening, weather and alerts, soil intelligence, irrigation planning or market comparisons.
5. Review saved actions, reminders and records in the workspace.

The free hosted backend can have a cold start. A live provider may temporarily return no data; the application labels unavailable data rather than inventing measurements.

## Core features

| Module | Capabilities |
| --- | --- |
| **AgroDoctor AI** | Photo-based leaf and produce screening, visible signs, uncertainty, saved cases and second-view comparison. |
| **Follow-up Copilot** | Crop check-ins, photo comparison, inspection reminders and treatment references for supported findings. |
| **FloodCrop & weather** | Location-specific weather, rainfall outlook, preparedness guidance and official flood-information links. |
| **Automatic weather alerts** | Heavy rain, strong wind, high temperature and next-day rain advisories for saved farm locations. |
| **Smart Soil Intelligence** | SoilGrids mapped topsoil estimates, modeled moisture and temperature, optional Copernicus surface saturation, soil report transcription and lab records. |
| **Irrigation & fertilizer** | Water requirement estimates using plot area and irrigation efficiency; nutrient ranges based on supported crop guidance and confirmed soil fertility classes. |
| **Field Watch** | Sentinel-2 vegetation monitoring with field boundaries, capture dates and cloud-screened comparisons; requires a running satellite worker. |
| **KrishiMarket & AgroRescue** | Buyer offer comparisons, market listings, optional auctions, harvest selling scenarios and cost-aware decisions. |
| **Farmer Chat** | Bilingual AI assistance with retrieved agricultural guidance, source references and browser-dependent voice input. |
| **Farm records** | Crop calendars, reminders, cash ledger, storage tracking, community reports and a selected-record offline notebook. |
| **Admin console** | Account and seller management, listings, orders, reports, audit records and model availability. |

## Weather notification workflow

Saved farm location → weather provider → risk rules → persistent in-app notification → notification bell.

When the hosted worker is running, near-term weather checks run approximately every 15 minutes; the in-app notification list refreshes every 30 seconds. Current advisory thresholds are:

| Alert | Trigger |
| --- | --- |
| Heavy rain | At least 30 mm forecast across six hourly intervals |
| Strong wind | Current/near-current estimate of at least 40 km/h |
| High temperature | Current/near-current estimate of at least 38°C |
| Tomorrow's rain | Daily rain forecast meeting the configured threshold |

Alerts are bilingual, deduplicated by farm, hazard and day for near-term hazards, and based on fresh, non-simulated forecast data. Near-term checks can fall back from Open-Meteo to MET Norway. Background phone push is not configured; SMS/email delivery requires a separately configured and verified channel. These advisories are not official emergency warnings.

## Architecture

```mermaid
flowchart TD
    U[Farmer or customer] --> W[Next.js bilingual workspace]
    W --> A[FastAPI REST API]
    A --> D[(Supabase PostgreSQL)]
    A --> S[Private media storage]
    A --> G[Groq AI and guidance retrieval]
    A --> P[Weather and soil providers]
    P --> O[Open-Meteo / MET Norway]
    P --> C[SoilGrids / Copernicus]
    A --> N[Weather alert worker]
    N --> D
    D --> A
    A --> W
```

| Layer | Technology |
| --- | --- |
| Frontend | Next.js, React, TypeScript, TanStack Query |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Data and media | Supabase PostgreSQL and private storage |
| AI | Groq vision/chat, curated agricultural retrieval, optional local PyTorch model bundles |
| Weather and geospatial | Open-Meteo, MET Norway, SoilGrids, Copernicus, Sentinel-2/Earth Search |
| Hosting | Vercel (web), Render (API), Supabase (database and media) |

## Deployment

| Service | Link |
| --- | --- |
| Live application | [zyntrix-agrosphere.vercel.app](https://zyntrix-agrosphere.vercel.app) |
| API documentation | [Swagger / OpenAPI](https://agrosphere-ai-backend.onrender.com/docs) |
| API readiness | [Health check](https://agrosphere-ai-backend.onrender.com/api/v1/health/ready) |
| Submission source | [farmer-experience-upgrades](https://github.com/Suraiyajannatmim/AgroSphere-AI/tree/farmer-experience-upgrades) |

The hosted competition demo uses the cloud demo tier. Local model installation and independent satellite monitoring are available as separate workflows. No live payment processing is enabled.

## Data quality and responsible AI

- Crop screening is decision support, not a confirmed diagnosis. Expert field validation is still needed.
- SoilGrids and regional moisture forecasts are estimates, not laboratory measurements; satellite relative saturation is distinct from volumetric water content.
- FloodCrop communicates rainfall preparedness rather than plot inundation probability.
- Marketplace demo records and selling assumptions are labeled. No guarantee of sale prices or crop outcomes is implied.
- User location consent, private media storage and account ownership boundaries are part of the existing design. Never commit credentials or private farm records.

## Run locally

Use Python 3.12 or 3.13 and Node.js 22 or 24 with npm. Docker builds use Python 3.12 and Node.js 24. The native example below uses PowerShell and SQLite.

```powershell
git clone --branch farmer-experience-upgrades https://github.com/Suraiyajannatmim/AgroSphere-AI.git
cd AgroSphere-AI
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r apps/api/requirements.txt
.\.venv\Scripts\python.exe scripts/setup_ai.py local
cd apps/api
..\..\.venv\Scripts\python.exe -m alembic upgrade head
..\..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In a second terminal, start from the repository root.

```powershell
cd apps/web
npm ci
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:8000/api/v1'
npm run dev
```

Open the English or Bangla workspace and sign in with your account. The API health endpoint confirms that the server is running. The readiness endpoint also checks the database, media storage and installed model bundles. [English workspace](http://127.0.0.1:3000/en) · [Bangla workspace](http://127.0.0.1:3000/bn) · [API reference](http://127.0.0.1:8000/docs) · [API health](http://127.0.0.1:8000/api/v1/health)

### AI on a fresh clone

The setup command installs the pinned CPU model bundles. Choose Tomato or Potato and upload a leaf photo to screen it without an API key. Farmer Chat also includes curated farm guidance. Enable Groq on the backend for cloud produce screening, automatic crop mode and generated chat answers. Run `python scripts/setup_ai.py check` for a readiness report. [AI setup on Windows, macOS, Linux and Docker](docs/ai-setup.md)

### Configure accounts and services

| Setting | When you need it |
| --- | --- |
| `SIGNUP_DATA_KEY` | New account signup with encrypted identity details and profile photos. Generate a Fernet key once with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` in the API environment. Keep it stable and private. |
| `GROQ_API_KEY` | Hosted vision screening and generated Farmer Chat answers. Keep it in the backend environment. The bundled guidance still works when the API is reachable and Groq is unavailable. |
| `DATABASE_URL` | Use your own PostgreSQL database or a separate SQLite database. Run Alembic against the selected database before starting the API. |
| `CORS_ORIGINS` | Allow the exact web origin when changing host names or ports. Use comma-separated origins. |
| `NEXT_PUBLIC_API_URL` | Set the web environment to the backend address ending in `/api/v1` before starting or building Next.js. |

Choose **Create account** to sign up with an email address or Bangladesh mobile number and a password. The browser takes you straight to your workspace. Users sign in with the same contact and password, and visitors can explore the demo when enabled. [Backend environment template](.env.example) · [Optional email verification API](docs/email-setup.md) · [Optional SMS verification API](docs/sms-setup.md)

### Provision an administrator

Run this from `apps/api` with the same database settings as the API. Use a fresh email for the admin account. The command prompts for the password in the terminal.

```powershell
..\..\.venv\Scripts\python.exe -m app.market_admin create-admin --email admin@example.com --name Operator
```

On the sign-up page, select **Admin sign in**. The API verifies the administrator role before serving any console data. Regular sign-up creates only farmer or customer accounts. The console summarizes farm activity as counts, with private photos, conversations and identity documents protected by the existing account boundaries. [Local admin sign-in](http://127.0.0.1:3000/en/admin) · [Account roles and operations](docs/marketplace.md#roles-and-authentication)

### Install local AgroDoctor models

Run these commands from the project root using the virtual environment created above. The installer downloads pinned artifacts and verifies their checksums.

```powershell
.\.venv\Scripts\python.exe -m pip install -r apps/api/requirements-ml.txt --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r ml/doctor/requirements-export.txt
.\.venv\Scripts\python.exe scripts/install_doctor_models.py
```

Restart the API after installation. The built-in bundles cover supported leaves. Groq supports leaf and produce screening, and locally trained tomato/potato leaf and produce models can be enabled as research previews through `AGRODOCTOR_RESEARCH_MODEL_DIR` and `AGRODOCTOR_RESEARCH_PRODUCE_MODEL_DIR`. Keep downloaded datasets, generated bundles, training checkpoints and private field photos outside the tracked project files. [Model catalog and configuration](docs/agrodoctor-multicrop.md) · [Kaggle workflow](docs/agrodoctor-kaggle-quickstart.md) · [Leaf and produce research](docs/agrodoctor-leaf-and-produce-followup.md)

### Use Docker and PostgreSQL

Install the local bundles above first so the Compose API readiness check can load the configured models. From the repository root, run:

```powershell
docker compose up -d --build
docker compose ps
```

Compose starts PostgreSQL, the FastAPI service, Next.js and the marketplace lifecycle worker. The stack keeps PostgreSQL and image data in named volumes. Defaults are web port `3100`, API port `8100` and PostgreSQL port `55432`. Use `WEB_PORT`, `API_PORT` and `DB_PORT` for local overrides. Existing SQLite data requires a separate migration. [Docker website](http://127.0.0.1:3100/en) · [Docker API reference](http://127.0.0.1:8100/docs)

## Repository and verification

| Path | Contents |
| --- | --- |
| `apps/web` | Next.js and React interface, unit tests and Playwright workflows |
| `apps/api` | FastAPI routes, SQLAlchemy models, migrations and API tests |
| `ml/doctor` | AgroDoctor dataset preparation, training, notebooks and evaluation |
| `data/agrodoctor` | Attribution, source audits and field intake templates |
| `docs` | Implementation notes, operations and evaluation evidence |

```powershell
# Repository root
.\.venv\Scripts\python.exe -m pytest -q ml/doctor/tests ml/doctor/test_prepare_kaggle_dataset.py
# apps/api
..\..\.venv\Scripts\python.exe -m pytest -q
# apps/web
npm run typecheck
npm test
npm run build
npm run test:e2e -- admin-console.spec.ts doctor-copilot.spec.ts doctor-farmer.spec.ts farmer-chat.spec.ts
```

Start both services before Playwright checks. Windows defaults to Microsoft Edge. To use installed Playwright Chromium, set `PLAYWRIGHT_CHANNEL=chromium`. CI can use the included workflow template. [CI template](docs/ci-workflow.yml) · [Architecture](docs/architecture.md) · [Current verification and limits](docs/status.md) · [Read-only MCP tools](docs/agrosphere-mcp.md)

## Further documentation

| Topic | Reference |
| --- | --- |
| AgroDoctor models and evidence | [Model setup](docs/agrodoctor-multicrop.md) · [Evidence](docs/evidence.md) · [Model card](docs/model_card.md) |
| Farmer Chat | [Retrieval and sources](docs/farmer-chat-rag.md) |
| Farm locations and tools | [Area selection](docs/area-selection.md) · [Farm tools](docs/farm-tools-plan.md) |
| Field Watch | [Satellite monitoring plan](docs/field-watch-plan.md) |
| Markets and harvest planning | [Marketplace](docs/marketplace.md) · [AgroRescue](docs/agrorescue.md) |
| Alerts and account recovery | [Farm updates and worker setup](docs/five-features.md) |
| Credits | [Crop image sources and licenses](docs/crop-images.md) |

## Team and attribution

**Team ZYNTRIX — AgroSphere AI**

This submission branch builds on the [original team repository](https://github.com/ShishiMaru81/AI-BUILDERS-) and retains its development history and attribution.

---

*Designed to help farmers make better-informed decisions from field to market.*
