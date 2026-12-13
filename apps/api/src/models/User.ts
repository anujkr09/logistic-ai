import mongoose, { type InferSchemaType } from 'mongoose';

export const roles = ['admin', 'staff', 'driver', 'customer'] as const;
const userSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: roles, required: true },
  status: { type: String, enum: ['active', 'disabled'], default: 'active', required: true },
}, { timestamps: true, collection: 'zyraviq_v2_users', strict: 'throw' });
userSchema.index({ companyId: 1, email: 1 }, { unique: true });

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = (mongoose.models.UserV2 as mongoose.Model<User> | undefined) ?? mongoose.model<User>('UserV2', userSchema);
