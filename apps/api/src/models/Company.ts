import mongoose, { type InferSchemaType } from 'mongoose';

const companySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
}, { timestamps: true, collection: 'zyraviq_v2_companies', strict: 'throw' });
companySchema.index({ name: 1 }, { unique: true });

export type Company = InferSchemaType<typeof companySchema>;
export const CompanyModel = (mongoose.models.CompanyV2 as mongoose.Model<Company> | undefined) ?? mongoose.model<Company>('CompanyV2', companySchema);
