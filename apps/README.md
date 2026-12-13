# ZYRAVIQ rebuild workspace

This directory contains the new TypeScript application. The original application remains intact until the final replacement is approved.

## Phase 1

- `web`: Next.js and Tailwind user interface
- `api`: Express and TypeScript API
- MongoDB collections are explicitly named `zyraviq_v2_*` so Phase 1 does not reuse or overwrite collections from the old application.
- Login uses an eight-hour server-side session. The browser receives only an `HttpOnly` cookie; the database stores a SHA-256 hash of the session token.
- Team invitations are single-use, expire after 48 hours, and are sent through Resend. Invitations cannot grant administrator access.
- The first administrator is created only by the restricted bootstrap command. There is no public administrator registration route.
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
- Invoice records are stored in `zyraviq_v2_invoices`; invoice sequence numbers are held on the new company record. The database preparation command adds invoice indexes but has not been run.

## Phase 5 (provider connection pending approval)

- The authenticated assistant screen is available at `/assistant`, and the API endpoint is role protected. The UI keeps conversation state only in the current browser tab.
- The endpoint deliberately returns an unavailable response and sends no prompt, conversation, or company data to a model provider. The external model connection was held for explicit approval of the provider and the data it would receive.
- Before enabling an external model, approve the provider and data scope. The proposed safe scope is role-scoped shipment status counts, a limited list of tracking numbers/statuses/recorded event times/coarse event locations, and the user's question. It excludes contact data, full addresses, notes, invoices, and proof documents. Conversation history can be omitted.
- An enabled assistant must remain read-only, label missing facts as unavailable, never invent ETAs or operational data, and never trigger shipment actions. Provider credentials belong only in the API service environment.

## Local environment

Copy `api/.env.example` to `api/.env` and `web/.env.example` to `web/.env.local`. Keep real values out of Git. The API needs:

- `MONGODB_URI`: the existing MongoDB connection string, entered only in the local ignored environment file or the hosting provider's secret environment settings
- `WEB_ORIGIN`: the exact browser origin, such as `http://localhost:3000`
- `RESEND_API_KEY` and `EMAIL_FROM`: Resend credentials and a verified sender, needed to deliver invitations
- `SMS_WEBHOOK_URL` and `SMS_WEBHOOK_TOKEN`: optional SMS gateway endpoint and bearer token; use HTTPS in production
- `BOOTSTRAP_COMPANY_NAME`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`: temporary values used only for the first administrator bootstrap

The web application needs `NEXT_PUBLIC_API_URL`, pointing to the API origin. For separate hosted services, set `WEB_ORIGIN` on the API to the exact web-service origin, and set `NEXT_PUBLIC_API_URL` on the web service to the API origin.

The SMS webhook receives a JSON body with `to`, `message`, `trackingNumber`, and `status`, plus `Authorization: Bearer <SMS_WEBHOOK_TOKEN>` when a token is configured. The endpoint should return a successful HTTP status only after the provider accepts the message. Configure these values in the API service's environment settings; never put credentials in the repository.

## Database setup gate

Do not connect this application to the live database until a current backup has been created and verified and the current schema/index plan has been approved. The new application uses the same database URI but creates only prefixed collections. The `prepare-schema` and `bootstrap-admin` commands write to MongoDB; they have not been run.

After backup and approval, prepare the indexes with `npm run prepare-schema --workspace @zyraviq/api`, then run the one-time administrator bootstrap with `npm run bootstrap-admin --workspace @zyraviq/api` from a controlled environment. Remove the bootstrap password from that environment after use. Never paste secrets into source files or commit them.

## Hosting

The planned hosted layout is one Node service for the API and one Node service for the Next.js application, both configured with their environment settings in the hosting provider. The API connects to the existing MongoDB service. Do not point the new services at production or push a deployment-triggering branch until the database backup, schema approval, and deployment settings are reviewed.
