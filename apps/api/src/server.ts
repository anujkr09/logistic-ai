import express from 'express';
import mongoose from 'mongoose';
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
import { NotificationDeliveryModel } from './models/NotificationDelivery.js';
import { InvoiceModel } from './models/Invoice.js';
import { trackingRouter, shipmentRouter, teamRouter } from './routes/shipments.js';
import { invoiceRouter } from './routes/invoices.js';
import { dashboardRouter, reportsRouter } from './routes/reports.js';
import { assistantRouter } from './routes/assistant.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.WEB_ORIGIN, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Recipient-Name'] }));
app.use(express.json({ limit: '32kb', strict: true }));
app.use(cookieParser());
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.get('/health', (_req, res) => res.json({ ok: true, service: 'zyraviq-api' }));
app.use('/api/auth', authRouter);
app.use('/api/shipments', shipmentRouter);
app.use('/api/tracking', trackingRouter);
app.use('/api/team', teamRouter);
app.use('/api/invoices', invoiceRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/assistant', assistantRouter);
app.use((_req, res) => res.status(404).json({ message: 'The requested resource was not found.' }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Request failed.');
  const status = (error as { status?: number; statusCode?: number } | null)?.status ?? (error as { statusCode?: number } | null)?.statusCode;
  if (status === 413) return res.status(413).json({ message: 'The proof image exceeds the 5 MB limit.' });
  res.status(500).json({ message: 'The request could not be completed.' });
});

await connectDatabase();
for (const [model, required] of [
  [CompanyModel, ['name_1']],
  [UserModel, ['companyId_1_email_1']],
  [InviteModel, ['tokenHash_1', 'expiresAt_1']],
  [SessionModel, ['tokenHash_1', 'expiresAt_1']],
  [ShipmentModel, ['trackingNumber_1', 'companyId_1_createdAt_-1', 'companyId_1_customerId_1_createdAt_-1', 'companyId_1_assignedDriverId_1_createdAt_-1']],
  [NotificationDeliveryModel, ['companyId_1_shipmentId_1_createdAt_-1']],
  [InvoiceModel, ['companyId_1_invoiceNumber_1', 'companyId_1_shipmentId_1', 'companyId_1_createdAt_-1', 'companyId_1_customerId_1_createdAt_-1', 'companyId_1_paidAt_-1', 'companyId_1_status_1_createdAt_-1']],
] as const) {
  const indexes = await model.collection.indexes();
  const present = new Set(indexes.map((index: { name?: string }) => index.name));
  if (required.some((name) => !present.has(name))) throw new Error(`Database indexes are not prepared for ${model.collection.collectionName}. Back up the database, review the approved schema, then run the prepare-schema command.`);
}
const database = mongoose.connection.db;
if (!database) throw new Error('MongoDB connection is unavailable.');
for (const [collectionName, requiredIndex] of [
  ['zyraviq_v2_pod.files', 'filename_1_uploadDate_1'],
  ['zyraviq_v2_pod.chunks', 'files_id_1_n_1'],
] as const) {
  const indexes = await database.collection(collectionName).indexes();
  if (!indexes.some((index: { name?: string }) => index.name === requiredIndex)) throw new Error(`Database indexes are not prepared for ${collectionName}. Back up the database, review the approved schema, then run the prepare-schema command.`);
}
app.listen(config.PORT, '0.0.0.0', () => console.info(`ZYRAVIQ API listening on port ${config.PORT}`));
