import mongoose, { type InferSchemaType } from 'mongoose';

const notificationDeliverySchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  shipmentId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  eventStatus: { type: String, required: true },
  eventAt: { type: Date, required: true },
  channel: { type: String, enum: ['sms', 'email'], required: true },
  contactType: { type: String, enum: ['sender', 'recipient'], required: true },
  recipientHash: { type: String, required: true },
  state: { type: String, enum: ['sent', 'failed', 'pending_configuration'], required: true },
  providerReference: { type: String, default: '' },
  failureCode: { type: String, default: '' },
}, { timestamps: true, collection: 'zyraviq_v2_notification_deliveries', strict: 'throw' });
notificationDeliverySchema.index({ companyId: 1, shipmentId: 1, createdAt: -1 });

export type NotificationDelivery = InferSchemaType<typeof notificationDeliverySchema>;
export const NotificationDeliveryModel = (mongoose.models.NotificationDeliveryV2 as mongoose.Model<NotificationDelivery> | undefined)
  ?? mongoose.model<NotificationDelivery>('NotificationDeliveryV2', notificationDeliverySchema);
