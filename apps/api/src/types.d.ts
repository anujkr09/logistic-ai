import type { Types } from 'mongoose';
import type { Request } from 'express';
import type { roles } from './models/User.js';

export type UserRole = typeof roles[number];
export type AuthIdentity = { id: Types.ObjectId; companyId: Types.ObjectId; role: UserRole; name: string; email: string };
declare global {
  namespace Express {
    interface Request { auth?: AuthIdentity }
  }
}
export type { Request };
