import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { InvoiceModel } from '../models/Invoice.js';
import { ShipmentModel, shipmentStatuses } from '../models/Shipment.js';

export const dashboardRouter = Router();
export const reportsRouter = Router();
dashboardRouter.use(requireAuth);
reportsRouter.use(requireAuth);

function canView(req: import('express').Request, res: import('express').Response) {
  if (req.auth!.role === 'admin' || req.auth!.role === 'staff') return true;
  res.status(403).json({ message: 'Only administrators and staff can view company reports.' });
  return false;
}

function dateFilter(query: Record<string, unknown>) {
  const parsed = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).safeParse(query);
  if (!parsed.success) return { error: 'Use dates in YYYY-MM-DD format.' } as const;
  const filter: Record<string, Date> = {};
  if (parsed.data.from) {
    const from = new Date(`${parsed.data.from}T00:00:00.000Z`);
    if (!Number.isFinite(from.getTime()) || from.toISOString().slice(0, 10) !== parsed.data.from) return { error: 'Enter a valid start date.' } as const;
    filter.$gte = from;
  }
  if (parsed.data.to) {
    const through = new Date(`${parsed.data.to}T00:00:00.000Z`);
    if (!Number.isFinite(through.getTime()) || through.toISOString().slice(0, 10) !== parsed.data.to) return { error: 'Enter a valid end date.' } as const;
    through.setUTCDate(through.getUTCDate() + 1);
    filter.$lt = through;
  }
  if (filter.$gte && filter.$lt && filter.$gte >= filter.$lt) return { error: 'The start date must be on or before the end date.' } as const;
  return { filter } as const;
}

function round(value: number | null | undefined) {
  return value == null ? null : Math.round(value * 100) / 100;
}

async function shipmentReport(companyId: unknown, createdAt: Record<string, Date> = {}) {
  const match: Record<string, unknown> = { companyId, ...(Object.keys(createdAt).length ? { createdAt } : {}) };
  const [grouped, deliveryTime] = await Promise.all([
    ShipmentModel.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ShipmentModel.aggregate([
      { $match: { ...match, status: 'Delivered' } },
      { $project: {
        createdAt: 1,
        bookingEvent: { $arrayElemAt: [{ $filter: { input: { $ifNull: ['$history', []] }, as: 'event', cond: { $eq: ['$$event.status', 'Booked'] } } }, 0] },
        deliveryEvent: { $arrayElemAt: [{ $filter: { input: { $ifNull: ['$history', []] }, as: 'event', cond: { $eq: ['$$event.status', 'Delivered'] } } }, -1] },
      } },
      { $project: { startAt: { $ifNull: ['$bookingEvent.occurredAt', '$createdAt'] }, endAt: '$deliveryEvent.occurredAt' } },
      { $match: { endAt: { $type: 'date' }, $expr: { $gte: ['$endAt', '$startAt'] } } },
      { $group: { _id: null, averageMilliseconds: { $avg: { $subtract: ['$endAt', '$startAt'] } }, completed: { $sum: 1 } } },
    ]),
  ]);
  const counts = new Map<string, number>(grouped.map((item) => [String(item._id), Number(item.count)]));
  const statusCounts = shipmentStatuses.map((status) => ({ status, count: counts.get(status) || 0 }));
  return {
    totalShipments: statusCounts.reduce((total, item) => total + item.count, 0),
    statusCounts,
    averageActualDeliveryDays: round(deliveryTime[0] ? Number(deliveryTime[0].averageMilliseconds) / 86_400_000 : null),
    deliveriesWithRecordedTimes: Number(deliveryTime[0]?.completed || 0),
  };
}

async function billingReport(companyId: unknown, createdAt?: Record<string, Date>, paidAt?: Record<string, Date>) {
  const [grouped, payments] = await Promise.all([
    InvoiceModel.aggregate([
      { $match: { companyId, ...(createdAt ? { createdAt } : {}) } },
      { $group: { _id: '$status', count: { $sum: 1 }, totalPaise: { $sum: '$totalPaise' } } },
    ]),
    InvoiceModel.aggregate([
      { $match: { companyId, status: 'paid', ...(paidAt ? { paidAt } : {}) } },
      { $group: { _id: null, count: { $sum: 1 }, totalPaise: { $sum: '$totalPaise' } } },
    ]),
  ]);
  return {
    currency: 'INR',
    invoiceStates: ['draft', 'issued', 'paid', 'void'].map((status) => {
      const row = grouped.find((item) => item._id === status);
      return { status, count: Number(row?.count || 0), totalPaise: Number(row?.totalPaise || 0) };
    }),
    paymentsRecorded: { count: Number(payments[0]?.count || 0), totalPaise: Number(payments[0]?.totalPaise || 0) },
  };
}

dashboardRouter.get('/summary', async (req, res) => {
  if (!canView(req, res)) return;
  const [shipments, billing] = await Promise.all([shipmentReport(req.auth!.companyId), billingReport(req.auth!.companyId)]);
  res.json({ shipments, billing, generatedAt: new Date() });
});

reportsRouter.get('/shipments', async (req, res) => {
  if (!canView(req, res)) return;
  const dates = dateFilter(req.query as Record<string, unknown>);
  if ('error' in dates) return res.status(400).json({ message: dates.error });
  res.json({ ...await shipmentReport(req.auth!.companyId, dates.filter), period: { from: req.query.from || null, to: req.query.to || null } });
});

reportsRouter.get('/billing', async (req, res) => {
  if (!canView(req, res)) return;
  const dates = dateFilter(req.query as Record<string, unknown>);
  if ('error' in dates) return res.status(400).json({ message: dates.error });
  res.json({ ...await billingReport(req.auth!.companyId, dates.filter, dates.filter), period: { from: req.query.from || null, to: req.query.to || null } });
});
