import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { CompanyModel } from '../models/Company.js';
import { SessionModel } from '../models/Session.js';
import { UserModel } from '../models/User.js';
import { hashToken } from '../security.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[config.SESSION_COOKIE_NAME];
    if (!token) return res.status(401).json({ message: 'Sign in to continue.' });
    const session = await SessionModel.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).lean();
    if (!session) return res.status(401).json({ message: 'Your session has expired. Sign in again.' });
    const [user, company] = await Promise.all([
      UserModel.findOne({ _id: session.userId, companyId: session.companyId, status: 'active' }).lean(),
      CompanyModel.findOne({ _id: session.companyId, status: 'active' }).lean(),
    ]);
    if (!user || !company) return res.status(401).json({ message: 'This account is unavailable.' });
    req.auth = { id: user._id, companyId: user.companyId, role: user.role, name: user.name, email: user.email };
    next();
  } catch (error) { next(error); }
}

export function allowRoles(...allowed: Array<'admin' | 'staff' | 'driver' | 'customer'>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) return res.status(401).json({ message: 'Sign in to continue.' });
    if (!allowed.includes(req.auth.role)) return res.status(403).json({ message: 'You do not have permission to do this.' });
    next();
  };
}
