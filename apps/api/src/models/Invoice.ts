import mongoose, { type InferSchemaType } from 'mongoose';

const lineItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true, maxlength: 200 },
  quantity: { type: Number, required: true, min: 1, max: 1000 },
  unitPricePaise: { type: Number, required: true, min: 0, max: 1_000_000_000_000 },
  lineTotalPaise: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER },
}, { _id: false, strict: 'throw' });

const eventSchema = new mongoose.Schema({
  action: { type: String, enum: ['created', 'issued', 'paid', 'voided'], required: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, required: true },
  occurredAt: { type: Date, required: true },
  note: { type: String, maxlength: 300, default: '' },
}, { _id: false, strict: 'throw' });

const invoiceSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  shipmentId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  invoiceNumber: { type: String, required: true },
  currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
  billToName: { type: String, required: true, trim: true, maxlength: 120 },
  billToEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  lineItems: { type: [lineItemSchema], required: true, validate: [(items: unknown[]) => items.length > 0, 'An invoice must have at least one line item.'] },
  subtotalPaise: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER },
  taxPaise: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER, default: 0 },
  totalPaise: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER },
  dueAt: { type: Date, default: null },
  status: { type: String, enum: ['draft', 'issued', 'paid', 'void'], required: true, default: 'draft', index: true },
  issuedAt: { type: Date, default: null },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
  paidAt: { type: Date, default: null },
  paidBy: { type: mongoose.Schema.Types.ObjectId, default: null },
  paymentReference: { type: String, trim: true, maxlength: 100, default: '' },
  voidedAt: { type: Date, default: null },
  voidedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
  voidReason: { type: String, trim: true, maxlength: 300, default: '' },
  history: { type: [eventSchema], default: [] },
}, { timestamps: true, collection: 'zyraviq_v2_invoices', strict: 'throw', optimisticConcurrency: true });

invoiceSchema.index({ companyId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ companyId: 1, shipmentId: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['draft', 'issued', 'paid'] } } });
invoiceSchema.index({ companyId: 1, createdAt: -1 });
invoiceSchema.index({ companyId: 1, customerId: 1, createdAt: -1 });
invoiceSchema.index({ companyId: 1, paidAt: -1 });
invoiceSchema.index({ companyId: 1, status: 1, createdAt: -1 });

export type Invoice = InferSchemaType<typeof invoiceSchema>;
export const InvoiceModel = (mongoose.models.InvoiceV2 as mongoose.Model<Invoice> | undefined) ?? mongoose.model<Invoice>('InvoiceV2', invoiceSchema);
