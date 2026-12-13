import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, select: false },
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true, collection: 'zyraviq_v2_sessions', strict: 'throw' });

type Session = mongoose.InferSchemaType<typeof sessionSchema>;
export const SessionModel = (mongoose.models.SessionV2 as mongoose.Model<Session> | undefined) ?? mongoose.model<Session>('SessionV2', sessionSchema);
