import mongoose, { type InferSchemaType } from 'mongoose';

export const shipmentStatuses = ['Booked', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered', 'Exception', 'Cancelled'] as const;

const addressSchema = new mongoose.Schema({
  contactName: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, required: true, trim: true, match: /^\+[1-9]\d{7,14}$/ },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  addressLine: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  country: { type: String, required: true, trim: true, maxlength: 100 },
}, { _id: false, strict: 'throw' });

const eventSchema = new mongoose.Schema({
  status: { type: String, enum: shipmentStatuses, required: true },
  occurredAt: { type: Date, required: true, default: Date.now },
  actorId: { type: mongoose.Schema.Types.ObjectId, required: true },
  actorRole: { type: String, enum: ['admin', 'staff', 'driver'], required: true },
  city: { type: String, trim: true, maxlength: 100, default: '' },
  country: { type: String, trim: true, maxlength: 100, default: '' },
  internalNote: { type: String, trim: true, maxlength: 500, default: '' },
}, { strict: 'throw' });

const assignmentSchema = new mongoose.Schema({
  driverId: { type: mongoose.Schema.Types.ObjectId, required: true },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  assignedAt: { type: Date, required: true, default: Date.now },
}, { _id: false, strict: 'throw' });

const proofOfDeliverySchema = new mongoose.Schema({
  fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contentType: { type: String, enum: ['image/jpeg', 'image/png'], required: true },
  byteLength: { type: Number, required: true, max: 5 * 1024 * 1024 },
  recipientName: { type: String, required: true, trim: true, maxlength: 120 },
  driverId: { type: mongoose.Schema.Types.ObjectId, required: true },
  capturedAt: { type: Date, required: true },
}, { _id: false, strict: 'throw' });

const shipmentSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  assignedDriverId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  assignmentHistory: { type: [assignmentSchema], default: [] },
  trackingNumber: { type: String, required: true, unique: true, immutable: true },
  status: { type: String, enum: shipmentStatuses, required: true, default: 'Booked' },
  sender: { type: addressSchema, required: true },
  recipient: { type: addressSchema, required: true },
  parcel: {
    description: { type: String, trim: true, maxlength: 200, default: '' },
    weightKg: { type: Number, required: true, min: 0.01, max: 1000 },
    packageCount: { type: Number, required: true, min: 1, max: 100 },
  },
  alertsEnabled: { type: Boolean, default: false },
  proofOfDelivery: { type: proofOfDeliverySchema, default: null },
  history: { type: [eventSchema], default: [] },
}, { timestamps: true, collection: 'zyraviq_v2_shipments', strict: 'throw', optimisticConcurrency: true });

shipmentSchema.index({ companyId: 1, createdAt: -1 });
shipmentSchema.index({ companyId: 1, customerId: 1, createdAt: -1 });
shipmentSchema.index({ companyId: 1, assignedDriverId: 1, createdAt: -1 });
shipmentSchema.index({ companyId: 1, status: 1, createdAt: -1 });

export type Shipment = InferSchemaType<typeof shipmentSchema>;
export const ShipmentModel = (mongoose.models.ShipmentV2 as mongoose.Model<Shipment> | undefined) ?? mongoose.model<Shipment>('ShipmentV2', shipmentSchema);
