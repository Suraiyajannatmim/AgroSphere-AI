# Cloud deployment — AI-BUILDERS-

Use a new private Supabase Storage bucket (agrosphere-private, 20 MB limit), Supabase PostgreSQL, Render Docker backend and Netlify frontend. No cloud secrets belong in Git. Rotate any previously exposed credentials.

1. Reserve the Netlify site URL. Set CORS_ORIGINS on Render to that exact HTTPS origin, without a trailing slash.
2. Deploy the repository using render.yaml. Supply DATABASE_URL as the Supabase session-pooler URI (port 5432, sslmode=require, URL-encoded password). Set SUPABASE_URL to the project HTTPS URL and SUPABASE_SECRET_KEY to the new server-only secret key. Generate a stable Fernet key with python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())" for SIGNUP_DATA_KEY; preserve it across restarts. Alembic runs before Uvicorn starts. Never expose any of these secrets through Netlify or NEXT_PUBLIC variables.
3. Verify /api/v1/health and /api/v1/health/ready. If free Render memory is insufficient, use a larger instance or explicitly opt into deploy/api-cloud.Dockerfile with GROQ_API_KEY and a supported GROQ_VISION_MODEL; the lightweight image does not include local inference. The main Dockerfile preserves local models.
4. Set Netlify NEXT_PUBLIC_API_URL to the actual HTTPS backend URL ending /api/v1. Build from the same branch using netlify.toml. Existing preflight checks backend and CORS.
5. For password accounts, configure the existing authentication policy and email/SMS verification provider as required. Do not use real sensitive identity data in a public demo.
6. Test isolated test accounts, save a plot and diagnosis, upload marketplace image/video, restart backend, recheck records/media and test unauthorized access and deletion. Existing local records and files are not automatically migrated. Back up before any migration.
7. Marketplace has an optional inline sweep while the web process is awake. Field Watch needs a separate running field-watch worker with rasterio; sleeping free services cannot guarantee scheduled monitoring.

Limitations: storage/DB operations are not a distributed transaction, so a failed delete after DB commit may leave a private orphan requiring cleanup. Health checks bucket access and privacy, not the full upload/download/delete lifecycle. Live cloud testing, complete regression suite and Docker build remain required. Netlify does not need the Supabase secret key.
