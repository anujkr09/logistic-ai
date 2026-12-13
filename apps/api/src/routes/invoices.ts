import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { assertSameOrigin, requireCsrf } from '../middleware/security.js';
import { CompanyModel } from '../models/Company.js';
import { InvoiceModel } from '../models/Invoice.js';
import { ShipmentModel } from '../models/Shipment.js';

export const invoiceRouter = Router();
invoiceRouter.use(requireAuth);
const activeStatuses = ['draft', 'issued', 'paid'] as const;
const lineItemsInput = z.array(z.object({
  description: z.string().trim().min(1).max(200),
  quantity: z.number().int().min(1).max(1000),
  unitPricePaise: z.number().int().min(0).max(1_000_000_000_000),
})).min(1).max(20);

function canManage(role: string) { return role === 'admin' || role === 'staff'; }
function invoiceView(invoice: any, role: string) {
  return {
    id: String(invoice._id),
    invoiceNumber: invoice.invoiceNumber,
    shipmentId: String(invoice.shipmentId),
    billToName: invoice.billToName,
    ...(role !== 'customer' ? { billToEmail: invoice.billToEmail } : {}),
    currency: invoice.currency,
    lineItems: invoice.lineItems,
    subtotalPaise: invoice.subtotalPaise,
    taxPaise: invoice.taxPaise,
    totalPaise: invoice.totalPaise,
    dueAt: invoice.dueAt,
    status: invoice.status,
    issuedAt: invoice.issuedAt,
    paidAt: invoice.paidAt,
    paymentReference: invoice.paymentReference,
    voidReason: invoice.status === 'void' ? invoice.voidReason : '',
    createdAt: invoice.createdAt,
    history: (invoice.history || []).map((event: { action: string; occurredAt: Date; note?: string }) => ({ action: event.action, occurredAt: event.occurredAt, ...(role !== 'customer' && event.note ? { note: event.note } : {}) })),
  };
}

function scopedFilter(req: import('express').Request) {
  const filter: Record<string, unknown> = { companyId: req.auth!.companyId };
  if (req.auth!.role === 'customer') filter.customerId = req.auth!.id;
  return filter;
}

invoiceRouter.get('/', async (req, res) => {
  if (req.auth!.role === 'driver') return res.status(403).json({ message: 'Billing is not available to driver accounts.' });
  const filter = scopedFilter(req);
  if (req.auth!.role === 'customer') filter.status = { $ne: 'draft' };
  const invoices = await InvoiceModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ invoices: invoices.map((invoice) => invoiceView(invoice, req.auth!.role)) });
});

invoiceRouter.get('/eligible-shipments', async (req, res) => {
  if (!canManage(req.auth!.role)) return res.status(403).json({ message: 'Only staff can prepare invoices.' });
  const alreadyInvoiced = await InvoiceModel.find({ companyId: req.auth!.companyId, status: { $in: activeStatuses } }).distinct('shipmentId');
  const shipments = await ShipmentModel.find({ companyId: req.auth!.companyId, status: 'Delivered', _id: { $nin: alreadyInvoiced } })
    .sort({ updatedAt: -1 }).limit(100).select('trackingNumber recipient.city recipient.country sender.contactName sender.email').lean();
  res.json({ shipments: shipments.map((shipment) => ({
    id: String(shipment._id), trackingNumber: shipment.trackingNumber,
    destination: `${shipment.recipient.city}, ${shipment.recipient.country}`,
    billToName: shipment.sender.contactName,
    billToEmail: shipment.sender.email || '',
  })) });
});

invoiceRouter.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || req.auth!.role === 'driver') return res.status(404).json({ message: 'Invoice not found.' });
  const filter: Record<string, unknown> = { ...scopedFilter(req), _id: req.params.id };
  if (req.auth!.role === 'customer') filter.status = { $ne: 'draft' };
  const invoice = await InvoiceModel.findOne(filter).lean();
  if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });
  res.json({ invoice: invoiceView(invoice, req.auth!.role) });
});

invoiceRouter.post('/', assertSameOrigin, requireCsrf, async (req, res) => {
  const auth = req.auth!;
  if (!canManage(auth.role)) return res.status(403).json({ message: 'Only staff can prepare invoices.' });
  const input = z.object({
    shipmentId: z.string().regex(/^[a-f\d]{24}$/i),
    lineItems: lineItemsInput,
    taxPaise: z.number().int().min(0).max(1_000_000_000_000).default(0),
    dueAt: z.string().datetime().optional(),
  }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'Enter a delivered shipment and valid invoice amounts.' });
  const shipment = await ShipmentModel.findOne({ _id: input.data.shipmentId, companyId: auth.companyId, status: 'Delivered' }).lean();
  if (!shipment) return res.status(404).json({ message: 'Delivered shipment not found in your company.' });
  const subtotalPaise = input.data.lineItems.reduce((total, item) => total + item.quantity * item.unitPricePaise, 0);
  const totalPaise = subtotalPaise + input.data.taxPaise;
  if (!Number.isSafeInteger(subtotalPaise) || !Number.isSafeInteger(totalPaise)) return res.status(400).json({ message: 'The invoice total is too large.' });
  const company = await CompanyModel.findOneAndUpdate({ _id: auth.companyId, status: 'active' }, { $inc: { invoiceSequence: 1 } }, { new: true });
  if (!company) return res.status(404).json({ message: 'Company not found.' });
  const now = new Date();
  const invoiceNumber = `ZYR-${now.getUTCFullYear()}-${String(company.invoiceSequence).padStart(6, '0')}`;
  let invoice;
  try { invoice = await InvoiceModel.create({
    companyId: auth.companyId, shipmentId: shipment._id, customerId: shipment.customerId,
    createdBy: auth.id, invoiceNumber, currency: 'INR',
    billToName: shipment.sender.contactName, billToEmail: shipment.sender.email || '',
    lineItems: input.data.lineItems.map((item) => ({ ...item, lineTotalPaise: item.quantity * item.unitPricePaise })),
    subtotalPaise, taxPaise: input.data.taxPaise, totalPaise,
    dueAt: input.data.dueAt ? new Date(input.data.dueAt) : null,
    status: 'draft', history: [{ action: 'created', actorId: auth.id, occurredAt: now }],
  }); } catch (error) {
    if ((error as { code?: number } | null)?.code === 11000) return res.status(409).json({ message: 'An active invoice already exists for this shipment.' });
    throw error;
  }
  res.status(201).json({ invoice: invoiceView(invoice.toObject(), auth.role) });
});

invoiceRouter.post('/:id/issue', assertSameOrigin, requireCsrf, async (req, res) => {
  if (!canManage(req.auth!.role)) return res.status(403).json({ message: 'Only staff can issue invoices.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Invoice not found.' });
  const invoice = await InvoiceModel.findOne({ _id: req.params.id, companyId: req.auth!.companyId });
  if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });
  if (invoice.status !== 'draft') return res.status(409).json({ message: 'Only a draft invoice can be issued.' });
  const now = new Date();
  invoice.status = 'issued'; invoice.issuedAt = now; invoice.issuedBy = req.auth!.id;
  invoice.history.push({ action: 'issued', actorId: req.auth!.id, occurredAt: now });
  await invoice.save();
  res.json({ invoice: invoiceView(invoice.toObject(), req.auth!.role) });
});

invoiceRouter.post('/:id/mark-paid', assertSameOrigin, requireCsrf, async (req, res) => {
  if (!canManage(req.auth!.role)) return res.status(403).json({ message: 'Only staff can record payments.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Invoice not found.' });
  const input = z.object({ paymentReference: z.string().trim().max(100).optional().default('') }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'Enter a valid payment reference.' });
  const invoice = await InvoiceModel.findOne({ _id: req.params.id, companyId: req.auth!.companyId });
  if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });
  if (invoice.status !== 'issued') return res.status(409).json({ message: 'Only an issued invoice can be marked paid.' });
  const now = new Date();
  invoice.status = 'paid'; invoice.paidAt = now; invoice.paidBy = req.auth!.id; invoice.paymentReference = input.data.paymentReference;
  invoice.history.push({ action: 'paid', actorId: req.auth!.id, occurredAt: now });
  await invoice.save();
  res.json({ invoice: invoiceView(invoice.toObject(), req.auth!.role) });
});

invoiceRouter.post('/:id/void', assertSameOrigin, requireCsrf, async (req, res) => {
  if (!canManage(req.auth!.role)) return res.status(403).json({ message: 'Only staff can void invoices.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Invoice not found.' });
  const input = z.object({ reason: z.string().trim().min(3).max(300) }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'Enter a reason for voiding this invoice.' });
  const invoice = await InvoiceModel.findOne({ _id: req.params.id, companyId: req.auth!.companyId });
  if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });
  if (invoice.status === 'paid' || invoice.status === 'void') return res.status(409).json({ message: 'This invoice cannot be voided.' });
  const now = new Date();
  invoice.status = 'void'; invoice.voidedAt = now; invoice.voidedBy = req.auth!.id; invoice.voidReason = input.data.reason;
  invoice.history.push({ action: 'voided', actorId: req.auth!.id, occurredAt: now, note: input.data.reason });
  await invoice.save();
  res.json({ invoice: invoiceView(invoice.toObject(), req.auth!.role) });
});
