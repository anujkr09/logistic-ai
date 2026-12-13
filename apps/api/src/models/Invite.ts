import mongoose from 'mongoose';
import { roles } from './User.js';

const inviteSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  role: { type: String, enum: roles.filter((role) => role !== 'admin'), required: true },
  tokenHash: { type: String, required: true, select: false, unique: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  acceptedAt: { type: Date, default: null },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
}, { timestamps: true, collection: 'zyraviq_v2_invites', strict: 'throw' });
inviteSchema.index({ companyId: 1, email: 1, acceptedAt: 1 });

type Invite = mongoose.InferSchemaType<typeof inviteSchema>;
export const InviteModel = (mongoose.models.InviteV2 as mongoose.Model<Invite> | undefined) ?? mongoose.model<Invite>('InviteV2', inviteSchema);
