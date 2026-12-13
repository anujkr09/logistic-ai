# ZYRAVIQ

ZYRAVIQ is a logistics platform for company staff, drivers, and customers.

## Application

- `apps/web`: Next.js, TypeScript, and Tailwind web application
- `apps/api`: Node.js, TypeScript, Express, and MongoDB API
- `apps/README.md`: phase notes, environment setup, database safety gate, and verification commands

## Local development

1. Install Node.js 22 and npm.
2. Run `npm ci`.
3. Copy `apps/api/.env.example` to the ignored `apps/api/.env` and set local values.
4. Copy `apps/web/.env.example` to `apps/web/.env.local`.
5. Run `npm run dev`.

Run `npm test` and `npm run build` before a release. Do not connect to the existing database or run the schema preparation command before making and verifying a backup.

## Branches and hosting

- The previous application is preserved on the `legacy` branch.
- The rebuild is developed on the `rebuild` branch. `main` has not been replaced.
- `render.yaml` describes the rebuilt API and web services. Automatic deploy is disabled there; verify Render settings and database readiness before a manual deployment.
- Keep secrets in local ignored environment files or the hosting provider's secret settings. Never commit real values.
