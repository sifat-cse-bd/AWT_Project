# Deployment and recovery

## Start on one host

1. Copy `.env.example` to `.env` and set strong values for `DB_PASSWORD`,
   `JWT_SECRET`, and the first administrator credentials. Keep `.env` out of
   source control.
2. Set `PUBLIC_API_URL` to the public HTTPS API origin and `CORS_ORIGINS` to
   the exact frontend origin. Configure a private S3-compatible bucket and the
   Gemini API key/model if those features are enabled.
3. Run `docker compose up --build -d`. The API waits for PostgreSQL, applies
   pending TypeORM migrations, then starts. It listens on host loopback port
   5000; put a TLS reverse proxy in front of it before allowing internet users.
4. Check `GET /health/live` for process liveness and `GET /health/ready` for
   database readiness. Swagger is available at `/ChemFlow-api`.

Do not use `synchronize` to update a deployed schema. Migrations `0003` and
later preserve inventory, booking, assessment, and image history; their `down`
methods intentionally refuse to delete that data. Take a backup before running
new migrations.

## Backup and restore drill

With Docker Compose running and the `DB_NAME`/`DB_USERNAME` values available in
the shell environment:

```powershell
node scripts/backup.mjs
node scripts/restore-check.mjs .\backups\chemflow-<timestamp>.sql
```

The restore check creates a new database named `chemflow_restore_<timestamp>`
inside the Compose PostgreSQL service and leaves it available for inspection.
Backups should be copied to encrypted off-host storage on a schedule; the
repository script writes only a local SQL dump.

## Production operations still required

- Configure TLS termination and HTTPS redirects at the reverse proxy. Browser
  camera scanning requires HTTPS.
- Schedule encrypted off-host backups and periodically run the restore drill.
- Forward application and database logs to a monitored system. Add alerts for
  readiness failures, database capacity, backup failures, and S3/Gemini errors.
- Use managed PostgreSQL or a separately secured database host for production.
- Keep object storage private. The API issues short-lived signed URLs for
  documents and catalog images.
- The AI request limiter is in-memory and per process; use a shared rate-limit
  store before running multiple API replicas.
