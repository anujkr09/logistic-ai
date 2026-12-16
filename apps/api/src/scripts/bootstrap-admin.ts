import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { config } from '../config.js';
import { connectDatabase } from '../db.js';
import { CompanyModel } from '../models/Company.js';
import { UserModel } from '../models/User.js';

const companyName = process.env.BOOTSTRAP_COMPANY_NAME?.trim();
const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

try {
  if (!companyName || !name || !email || !password || password.length < 12) {
    throw new Error('Set BOOTSTRAP_COMPANY_NAME, BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and a 12-character BOOTSTRAP_ADMIN_PASSWORD in the process environment.');
  }
  await connectDatabase();
  if (await UserModel.exists({ role: 'admin' })) throw new Error('An administrator already exists. Bootstrap is disabled.');
  const company = await CompanyModel.create({ name: companyName, status: 'active' });
  await UserModel.create({ companyId: company._id, name, email, passwordHash: await bcrypt.hash(password, 12), role: 'admin', status: 'active' });
  console.info('Initial company administrator created. Remove bootstrap credentials from the environment now.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Bootstrap failed.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
