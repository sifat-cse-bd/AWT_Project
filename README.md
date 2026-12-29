# Chem Flow

## Database setup and deployment

Database schema changes are managed by TypeORM migrations. Schema synchronization
is disabled; do not enable `synchronize` in deployed environments.

For a new or updated database, configure `DB_HOST`, `DB_PORT`, `DB_USERNAME`,
`DB_PASSWORD`, and `DB_NAME`, then run:

```sh
npm run build
npm run migration:run
npm run start:prod
```

`migration:run` applies pending migrations in order. The safety migrations seed
the hazard-tag registry and compatibility rules, so they are available before
chemical registration. The application seeds its initial administrator when it
starts; set `ADMIN_ID`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` before
starting the application.

For an existing database, take a backup before applying migrations and verify
that any existing safety records satisfy the foreign-key constraints.
