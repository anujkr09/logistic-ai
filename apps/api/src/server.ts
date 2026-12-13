import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { connectDatabase } from './db.js';
import { authRouter } from './routes/auth.js';
import { CompanyModel } from './models/Company.js';
import { UserModel } from './models/User.js';
import { InviteModel } from './models/Invite.js';
import { SessionModel } from './models/Session.js';
import { ShipmentModel } from './models/Shipment.js';
import { trackingRouter, shipmentRouter, teamRouter } from './routes/shipments.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.WEB_ORIGIN, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'X-CSRF-Token'] }));
app.use(express.json({ limit: '32kb', strict: true }));
app.use(cookieParser());
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }));
app.get('/health', (_req, res) => res.json({ ok: true, service: 'zyraviq-api' }));
app.use('/api/auth', authRouter);
app.use('/api/shipments', shipmentRouter);
app.use('/api/tracking', trackingRouter);
app.use('/api/team', teamRouter);
app.use((_req, res) => res.status(404).json({ message: 'The requested resource was not found.' }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Request failed.');
  res.status(500).json({ message: 'The request could not be completed.' });
});

await connectDatabase();
for (const [model, required] of [
  [CompanyModel, ['name_1']],
  [UserModel, ['companyId_1_email_1']],
  [InviteModel, ['tokenHash_1', 'expiresAt_1']],
  [SessionModel, ['tokenHash_1', 'expiresAt_1']],
  [ShipmentModel, ['trackingNumber_1', 'companyId_1_createdAt_-1', 'companyId_1_customerId_1_createdAt_-1', 'companyId_1_assignedDriverId_1_createdAt_-1']],
] as const) {
  const indexes = await model.collection.indexes();
  const present = new Set(indexes.map((index: { name?: string }) => index.name));
  if (required.some((name) => !present.has(name))) throw new Error(`Database indexes are not prepared for ${model.collection.collectionName}. Back up the database, review the Phase 1 schema, then run the prepare-schema command after approval.`);
}
app.listen(config.PORT, '0.0.0.0', () => console.info(`ZYRAVIQ API listening on port ${config.PORT}`));
