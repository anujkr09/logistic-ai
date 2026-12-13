import { Router } from 'express';
import express from 'express';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import { randomToken } from '../security.js';
import { requireAuth } from '../middleware/auth.js';
import { assertSameOrigin, requireCsrf } from '../middleware/security.js';
import { ShipmentModel, shipmentStatuses } from '../models/Shipment.js';
import { UserModel } from '../models/User.js';
import { dispatchShipmentAlerts } from '../services/shipmentAlerts.js';
import type { AuthIdentity, UserRole } from '../types.js';
import { z } from 'zod';

export const shipmentRouter = Router();
shipmentRouter.use(requireAuth);

const address = z.object({
  contactName: z.string().trim().min(1).max(120),
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  email: z.union([z.string().trim().email().max(254), z.literal('')]).optional(),
  addressLine: z.string().trim().min(3).max(300),
  city: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(100),
});
const createInput = z.object({
  sender: address,
  recipient: address,
  customerEmail: z.union([z.string().trim().email().max(254), z.literal('')]).optional(),
  parcel: z.object({
    description: z.string().trim().max(200).optional().default(''),
    weightKg: z.coerce.number().positive().max(1000),
    packageCount: z.coerce.number().int().min(1).max(100),
  }),
  alertsEnabled: z.boolean().default(false),
});
const eventInput = z.object({
  status: z.enum(shipmentStatuses),
  city: z.string().trim().max(100).optional().default(''),
  country: z.string().trim().max(100).optional().default(''),
  internalNote: z.string().trim().max(500).optional().default(''),
});
const allowedTransitions: Record<(typeof shipmentStatuses)[number], readonly string[]> = {
  Booked: ['Picked Up', 'Exception', 'Cancelled'],
  'Picked Up': ['In Transit', 'Exception'],
  'In Transit': ['Out for Delivery', 'Exception'],
  'Out for Delivery': ['In Transit', 'Exception'],
  Exception: ['In Transit', 'Out for Delivery', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
};

function eventView(event: { status: string; occurredAt: Date; city?: string; country?: string }) {
  return { status: event.status, occurredAt: event.occurredAt, city: event.city || '', country: event.country || '' };
}

function shipmentView(shipment: any, role: UserRole) {
  const view: Record<string, unknown> = {
    id: String(shipment._id),
    trackingNumber: shipment.trackingNumber,
    status: shipment.status,
    createdAt: shipment.createdAt,
    updatedAt: shipment.updatedAt,
    parcel: shipment.parcel,
    history: (shipment.history || []).map(eventView),
  };
  if (role === 'admin' || role === 'staff' || role === 'customer') {
    view.sender = shipment.sender;
    view.recipient = shipment.recipient;
  } else {
    const recipient = { ...shipment.recipient };
    delete recipient.email;
    view.recipient = recipient;
  }
  if (role === 'admin' || role === 'staff') view.assignedDriverId = shipment.assignedDriverId ? String(shipment.assignedDriverId) : null;
  if (role === 'admin' || role === 'staff') view.assignmentHistory = (shipment.assignmentHistory || []).map((entry: { driverId: unknown; assignedBy: unknown; assignedAt: Date }) => ({ driverId: String(entry.driverId), assignedBy: String(entry.assignedBy), assignedAt: entry.assignedAt }));
  view.proofOfDelivery = shipment.proofOfDelivery ? { recipientName: shipment.proofOfDelivery.recipientName, capturedAt: shipment.proofOfDelivery.capturedAt } : null;
  return view;
}

function podBucket() {
  const database = mongoose.connection.db;
  if (!database) throw new Error('Database is not connected.');
  return new mongoose.mongo.GridFSBucket(database, { bucketName: 'zyraviq_v2_pod' });
}

function canRead(shipment: { companyId: unknown; customerId?: unknown; assignedDriverId?: unknown }, auth: AuthIdentity) {
  if (String(shipment.companyId) !== String(auth.companyId)) return false;
  if (auth.role === 'admin' || auth.role === 'staff') return true;
  if (auth.role === 'customer') return String(shipment.customerId || '') === String(auth.id);
  if (auth.role === 'driver') return String(shipment.assignedDriverId || '') === String(auth.id);
  return false;
}

shipmentRouter.get('/', async (req, res) => {
  const auth = req.auth!;
  const filter: Record<string, unknown> = { companyId: auth.companyId };
  if (auth.role === 'customer') filter.customerId = auth.id;
  if (auth.role === 'driver') filter.assignedDriverId = auth.id;
  const shipments = await ShipmentModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ shipments: shipments.map((shipment) => shipmentView(shipment, auth.role)) });
});

shipmentRouter.post('/', assertSameOrigin, requireCsrf, async (req, res) => {
  const auth = req.auth!;
  if (auth.role !== 'admin' && auth.role !== 'staff') return res.status(403).json({ message: 'Only staff can book shipments.' });
  const parsed = createInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Check the sender, recipient, and parcel details.' });
  let customerId = null;
  if (parsed.data.customerEmail) {
    const customer = await UserModel.findOne({ companyId: auth.companyId, email: parsed.data.customerEmail.toLowerCase(), role: 'customer', status: 'active' }).select('_id').lean();
    if (!customer) return res.status(400).json({ message: 'No active customer account matches that email in your company.' });
    customerId = customer._id;
  }
  const trackingNumber = `ZVQ-${randomToken(24)}`;
  const shipment = await ShipmentModel.create({
    companyId: auth.companyId,
    customerId,
    createdBy: auth.id,
    trackingNumber,
    status: 'Booked',
    sender: parsed.data.sender,
    recipient: parsed.data.recipient,
    parcel: parsed.data.parcel,
    alertsEnabled: parsed.data.alertsEnabled,
    history: [{ status: 'Booked', occurredAt: new Date(), actorId: auth.id, actorRole: auth.role, city: parsed.data.sender.city, country: parsed.data.sender.country }],
  });
  res.status(201).json({ shipment: shipmentView(shipment.toObject(), auth.role) });
});

shipmentRouter.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Shipment not found.' });
  const auth = req.auth!;
  const scope: Record<string, unknown> = { _id: req.params.id, companyId: auth.companyId };
  if (auth.role === 'customer') scope.customerId = auth.id;
  if (auth.role === 'driver') scope.assignedDriverId = auth.id;
  const shipment = await ShipmentModel.findOne(scope).lean();
  if (!shipment || !canRead(shipment, auth)) return res.status(404).json({ message: 'Shipment not found.' });
  res.json({ shipment: shipmentView(shipment, auth.role) });
});

shipmentRouter.get('/:id/proof-of-delivery', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Proof of delivery not found.' });
  const auth = req.auth!;
  const scope: Record<string, unknown> = { _id: req.params.id, companyId: auth.companyId };
  if (auth.role === 'customer') scope.customerId = auth.id;
  if (auth.role === 'driver') scope.assignedDriverId = auth.id;
  const shipment = await ShipmentModel.findOne(scope).lean();
  const proof = shipment?.proofOfDelivery;
  if (!shipment || !proof || !canRead(shipment, auth)) return res.status(404).json({ message: 'Proof of delivery not found.' });
  const bucket = podBucket();
  const [file] = await bucket.find({ _id: proof.fileId }).toArray();
  if (!file || String(file.metadata?.companyId || '') !== String(auth.companyId) || String(file.metadata?.shipmentId || '') !== String(shipment._id)) return res.status(404).json({ message: 'Proof of delivery not found.' });
  res.setHeader('Content-Type', proof.contentType);
  res.setHeader('Content-Length', String(proof.byteLength));
  res.setHeader('Content-Disposition', `attachment; filename="proof-of-delivery.${proof.contentType === 'image/png' ? 'png' : 'jpg'}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', 'sandbox');
  const download = bucket.openDownloadStream(proof.fileId);
  download.on('error', () => { if (!res.headersSent) res.status(404).end(); else res.destroy(); });
  download.pipe(res);
});

shipmentRouter.post('/:id/proof-of-delivery', assertSameOrigin, requireCsrf, express.raw({ type: ['image/jpeg', 'image/png'], limit: '5mb' }), async (req, res) => {
  const auth = req.auth!;
  if (auth.role !== 'driver') return res.status(403).json({ message: 'Only the assigned driver can submit proof of delivery.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Shipment not found.' });
  const shipment = await ShipmentModel.findOne({ _id: req.params.id, companyId: auth.companyId, assignedDriverId: auth.id });
  if (!shipment) return res.status(404).json({ message: 'Shipment not found.' });
  if (shipment.status !== 'Out for Delivery') return res.status(409).json({ message: 'Proof of delivery can be submitted only for a shipment that is out for delivery.' });
  if (shipment.proofOfDelivery) return res.status(409).json({ message: 'Proof of delivery has already been submitted.' });
  const contentType = req.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'image/jpeg' && contentType !== 'image/png') return res.status(415).json({ message: 'Upload a JPEG or PNG proof image.' });
  if (!Buffer.isBuffer(req.body) || req.body.length < 8 || req.body.length > 5 * 1024 * 1024) return res.status(400).json({ message: 'The proof image is invalid or exceeds 5 MB.' });
  const isJpeg = contentType === 'image/jpeg' && req.body[0] === 0xff && req.body[1] === 0xd8 && req.body[2] === 0xff;
  const isPng = contentType === 'image/png' && req.body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!isJpeg && !isPng) return res.status(415).json({ message: 'The file content does not match a supported image type.' });
  let recipientName = '';
  try { recipientName = decodeURIComponent(req.get('x-recipient-name') || ''); } catch { /* Invalid encoding is rejected below. */ }
  const validRecipient = z.string().trim().min(1).max(120).safeParse(recipientName);
  if (!validRecipient.success) return res.status(400).json({ message: 'Enter the name of the person who received the parcel.' });
  const bucket = podBucket();
  const extension = isPng ? 'png' : 'jpg';
  const upload = bucket.openUploadStream(`${shipment.trackingNumber}-${Date.now()}.${extension}`, {
    metadata: { companyId: String(auth.companyId), shipmentId: String(shipment._id), driverId: String(auth.id), contentType },
  });
  const fileId = upload.id as mongoose.Types.ObjectId;
  try {
    await new Promise<void>((resolve, reject) => {
      upload.once('finish', resolve);
      upload.once('error', reject);
      upload.end(req.body);
    });
  } catch (error) {
    await upload.abort().catch(() => undefined);
    throw error;
  }
  const capturedAt = new Date();
  shipment.proofOfDelivery = { fileId, contentType, byteLength: req.body.length, recipientName: validRecipient.data, driverId: auth.id, capturedAt };
  shipment.status = 'Delivered';
  shipment.history.push({ status: 'Delivered', occurredAt: capturedAt, actorId: auth.id, actorRole: 'driver', city: shipment.recipient.city, country: shipment.recipient.country });
  try { await shipment.save(); }
  catch (error) { await bucket.delete(fileId).catch(() => undefined); throw error; }
  const alerts = await dispatchShipmentAlerts(shipment, 'Delivered', capturedAt);
  res.status(201).json({ shipment: shipmentView(shipment.toObject(), auth.role), alerts });
});

shipmentRouter.patch('/:id/assignment', assertSameOrigin, requireCsrf, async (req, res) => {
  const auth = req.auth!;
  if (auth.role !== 'admin' && auth.role !== 'staff') return res.status(403).json({ message: 'Only staff can assign a driver.' });
  const input = z.object({ driverId: z.string().regex(/^[a-f\d]{24}$/i) }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'Select a valid driver.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Shipment not found.' });
  const [shipment, driver] = await Promise.all([
    ShipmentModel.findOne({ _id: req.params.id, companyId: auth.companyId }),
    UserModel.findOne({ _id: input.data.driverId, companyId: auth.companyId, role: 'driver', status: 'active' }).select('_id').lean(),
  ]);
  if (!shipment) return res.status(404).json({ message: 'Shipment not found.' });
  if (!driver) return res.status(404).json({ message: 'Active driver not found in your company.' });
  if (shipment.status === 'Delivered' || shipment.status === 'Cancelled') return res.status(409).json({ message: 'A completed shipment cannot be reassigned.' });
  if (String(shipment.assignedDriverId || '') === String(driver._id)) return res.status(409).json({ message: 'This driver is already assigned to the shipment.' });
  shipment.assignedDriverId = driver._id;
  shipment.assignmentHistory.push({ driverId: driver._id, assignedBy: auth.id, assignedAt: new Date() });
  await shipment.save();
  res.json({ shipment: shipmentView(shipment.toObject(), auth.role) });
});

shipmentRouter.post('/:id/events', assertSameOrigin, requireCsrf, async (req, res) => {
  const auth = req.auth!;
  const parsed = eventInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Select a valid status and location.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Shipment not found.' });
  const shipment = await ShipmentModel.findOne({ _id: req.params.id, companyId: auth.companyId });
  if (!shipment) return res.status(404).json({ message: 'Shipment not found.' });
  if (auth.role === 'customer') return res.status(403).json({ message: 'Customers cannot update shipment status.' });
  if (auth.role === 'driver' && String(shipment.assignedDriverId || '') !== String(auth.id)) return res.status(404).json({ message: 'Shipment not found.' });
  const nextStatus = parsed.data.status;
  if (nextStatus === 'Delivered') return res.status(409).json({ message: 'Submit proof of delivery to complete this shipment.' });
  if (!allowedTransitions[shipment.status as keyof typeof allowedTransitions]?.includes(nextStatus)) return res.status(409).json({ message: 'That status change is not allowed from the current status.' });
  if (auth.role === 'driver' && nextStatus === 'Cancelled') return res.status(403).json({ message: 'Drivers cannot cancel shipments.' });
  shipment.status = nextStatus;
  shipment.history.push({
    status: nextStatus,
    occurredAt: new Date(),
    actorId: auth.id,
    actorRole: auth.role as 'admin' | 'staff' | 'driver',
    city: parsed.data.city,
    country: parsed.data.country,
    internalNote: parsed.data.internalNote,
  });
  await shipment.save();
  const occurredAt = shipment.history.at(-1)?.occurredAt || new Date();
  const alerts = await dispatchShipmentAlerts(shipment, nextStatus, occurredAt);
  res.status(201).json({ shipment: shipmentView(shipment.toObject(), auth.role), alerts });
});

export const trackingRouter = Router();
const trackingLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false });
trackingRouter.get('/:trackingNumber', trackingLimiter, async (req, res) => {
  const trackingNumber = String(req.params.trackingNumber || '');
  if (!/^ZVQ-[A-Za-z0-9_-]{32}$/.test(trackingNumber)) return res.status(404).json({ message: 'Tracking number not found.' });
  const shipment = await ShipmentModel.findOne({ trackingNumber }).select('trackingNumber status history.occurredAt history.status history.city history.country createdAt').lean();
  if (!shipment) return res.status(404).json({ message: 'Tracking number not found.' });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ tracking: {
    trackingNumber: shipment.trackingNumber,
    status: shipment.status,
    bookedAt: shipment.createdAt,
    events: (shipment.history || []).map(eventView),
  } });
});

export const teamRouter = Router();
teamRouter.use(requireAuth);
teamRouter.get('/drivers', async (req, res) => {
  if (req.auth!.role !== 'admin' && req.auth!.role !== 'staff') return res.status(403).json({ message: 'Only staff can view the driver roster.' });
  const drivers = await UserModel.find({ companyId: req.auth!.companyId, role: 'driver', status: 'active' }).sort({ name: 1 }).select('name').lean();
  res.json({ drivers: drivers.map((driver) => ({ id: String(driver._id), name: driver.name })) });
});
