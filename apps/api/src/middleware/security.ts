import type { NextFunction, Request, Response } from 'express';
import { config, isProduction } from '../config.js';
import { safeEqual } from '../security.js';

export function assertSameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (!origin || origin !== config.WEB_ORIGIN) return res.status(403).json({ message: 'Request origin is not allowed.' });
  next();
}

export function requireCsrf(req: Request, res: Response, next: NextFunction) {
  const cookie = req.cookies?.zyraviq_csrf;
  const header = req.get('x-csrf-token');
  if (!cookie || !header || !safeEqual(cookie, header)) return res.status(403).json({ message: 'Security token is missing or invalid.' });
  next();
}

export const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
};
