# ZYRAVIQ rebuild workspace

This directory contains the new TypeScript application. The previous application source is preserved on the `legacy` branch. The approved rebuild is on `main` and `rebuild`.

## Phase 1

- `web`: Next.js and Tailwind user interface
- `api`: Express and TypeScript API
- MongoDB collections are explicitly named `zyraviq_v2_*` so Phase 1 does not reuse or overwrite collections from the old application.
- Login uses an eight-hour server-side session. The browser receives only an `HttpOnly` cookie; the database stores a SHA-256 hash of the session token.
- Team invitations are single-use, expire after 48 hours, and are sent through Resend. Invitations cannot grant administrator access.
- The first administrator can be created only through a one-time setup page protected by a private token, or by the trusted-terminal bootstrap command. Regular users cannot choose the administrator role.
- Index setup is additive. The API will not start until the required indexes exist.

## Phase 2

- Staff and administrators can book a shipment with actual sender, recipient, and parcel details. A customer account can be linked by its company-scoped email.
- Only administrators and staff can assign drivers. The selected driver must be active and belong to the same company.
- Customers can list only their own linked shipments. Drivers can list only shipments assigned to them. Staff and administrators can list company shipments.
- Status changes are explicit, authenticated actions with a constrained transition sequence and an actor recorded in the event. There is no automatic tracker.
- Public tracking numbers include 192 bits of randomness. The public tracking API is rate-limited and returns only status, event time, city, and country; shipment contact and address records are not selected.
- The shipment schema uses the `zyraviq_v2_shipments` collection and adds company, owner, driver, and tracking indexes through the separate schema preparation command.

## Phase 3

- Drivers have a compact mobile delivery list and can submit proof only for a shipment assigned to them while it is out for delivery.
- Proof images are limited to JPEG or PNG files up to 5 MB and stored in a private GridFS bucket. Downloads require a session and company/role authorization. Delivery is marked complete in the same shipment update that records the proof metadata.
- Staff cannot mark a shipment delivered without proof. The public tracking endpoint never includes proof metadata or a document link.
- Shipment alerts are disabled by default. Staff must confirm they have permission to contact the listed sender and recipient. Configured email and SMS providers get real status updates; each outcome is recorded without copying phone numbers or email addresses into the delivery log.
- Email uses the configured Resend key and verified sender. SMS uses the configured HTTPS webhook and optional bearer token. If a provider is unset or rejects a request, the app reports that state instead of claiming delivery.
- Proof files use the private `zyraviq_v2_pod` GridFS bucket, and alert delivery results use `zyraviq_v2_notification_deliveries`; the schema preparation command creates their required indexes and collections.

## Phase 4

- The operations dashboard and date-filtered reports read only recorded shipment, event, invoice, and payment data. Average delivery time uses actual booking and delivery event timestamps.
- Staff can draft invoices only for delivered shipments, enter the real charge and tax amount, issue the invoice, record a received payment, or void an unpaid invoice with a reason.
- The app does not calculate rates, tax percentages, currency conversions, estimated revenue, or collect payments. Payment totals include only invoices staff explicitly mark as paid.
- Invoices use INR and integer paise to avoid floating-point amounts. This follows the existing repository's India-specific PAN/GST fields; change the currency plan if the company bills in another currency.
- Invoice records are stored in `zyraviq_v2_invoices`; invoice sequence numbers are held on the new company record. The database preparation command adds invoice indexes.

## Phase 5

- The authenticated assistant screen is available at `/assistant`. API requests are role-scoped: customers see their shipments, drivers see assigned shipments, and staff/admin see company records.
- The OpenAI Responses API receives the current question plus status counts and at most 20 recent tracking numbers, current statuses, and recorded event times/coarse event locations. Conversation history, contact data, full addresses, notes, invoices, and proof documents are excluded. Provider storage is disabled with `store: false`.
- The assistant is read-only, says when information is unavailable, and must not invent ETAs or operational data. Requests are limited to 20 per IP per 15-minute window and have a 20-second provider timeout. Provider errors are returned without exposing provider response details.
- Set `OPENAI_API_KEY` in the API service environment (local `api/.env` or the hosting provider's API secret settings). `OPENAI_MODEL` is optional and defaults to `gpt-6.2-sol`. Never set either value in the web app or commit a real API key.

## Verification

- Run `npm test` for assistant company/role-scope and provider-payload privacy tests.
- Run `npm run build` for API TypeScript and web production builds.
- These checks do not connect to MongoDB or call OpenAI.

## Local environment

Copy `api/.env.example` to `api/.env` and `web/.env.example` to `web/.env.local`. Keep real values out of Git. The API needs:

- `MONGODB_URI`: the existing MongoDB connection string, entered only in the local ignored environment file or the hosting provider's secret environment settings
- `WEB_ORIGIN`: the exact browser origin, such as `http://localhost:3000`
- `RESEND_API_KEY` and `EMAIL_FROM`: Resend credentials and a verified sender, needed to deliver invitations
- `SMS_WEBHOOK_URL` and `SMS_WEBHOOK_TOKEN`: optional SMS gateway endpoint and bearer token; use HTTPS in production
- `OPENAI_API_KEY` and `OPENAI_MODEL`: OpenAI credential and optional model name for the assistant; API service only
- `INITIAL_ADMIN_SETUP_CODE`: temporary six-digit numeric code that protects the first-admin setup page. Remove it after the first administrator is created.

The web application needs `NEXT_PUBLIC_API_URL`, pointing to the API origin. For separate hosted services, set `WEB_ORIGIN` on the API to the exact web-service origin, and set `NEXT_PUBLIC_API_URL` on the web service to the API origin.

The SMS webhook receives a JSON body with `to`, `message`, `trackingNumber`, and `status`, plus `Authorization: Bearer <SMS_WEBHOOK_TOKEN>` when a token is configured. The endpoint should return a successful HTTP status only after the provider accepts the message. Configure these values in the API service's environment settings; never put credentials in the repository.

## Database setup gate

The first company administrator is created through `/setup-admin` only while `INITIAL_ADMIN_SETUP_CODE` is configured and no administrator exists. Generate a code with `node -e "console.log(String(require('crypto').randomInt(0, 1000000)).padStart(6, '0'))"`, set it in the API service environment, and deploy. The page requires the private code and a 16-character password. Requests are rate limited, and setup locks after five incorrect codes. It closes permanently after the first account is created. Remove the code from the API environment and redeploy after setup. Staff, drivers, and customers continue to join through invitations.

As an alternative, run `npm run bootstrap-admin --workspace @zyraviq/api` from a trusted terminal with `MONGODB_URI`, `WEB_ORIGIN`, `BOOTSTRAP_COMPANY_NAME`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and a temporary `BOOTSTRAP_ADMIN_PASSWORD` set in the environment. Never paste passwords or setup codes into source files or commit them.

## Hosting

The Render blueprint defines the API and Next.js services using the existing public service names. Auto-deploy is disabled in the blueprint, so deploy manually after setting the API's `MONGODB_URI` and temporary `INITIAL_ADMIN_SETUP_CODE`. Render keeps `sync: false` values outside this repository. The local Docker Compose hostname `mongo` is not usable from Render. For local development with Compose's published port, use `mongodb://127.0.0.1:27017/zyraviq_ai_logistics` only when that MongoDB instance is running and backed up.

Before any future schema change or cleanup, create and verify a current backup. The schema command adds indexes and the private POD GridFS collections; it does not edit or delete documents. Keep the old Render AI service until the new API and web services are verified, then remove it manually from Render if it is no longer used.
