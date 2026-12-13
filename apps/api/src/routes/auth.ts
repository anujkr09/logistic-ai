import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { CompanyModel } from '../models/Company.js';
import { InviteModel } from '../models/Invite.js';
import { SessionModel } from '../models/Session.js';
import { UserModel } from '../models/User.js';
import { cookieOptions, assertSameOrigin, requireCsrf } from '../middleware/security.js';
import { requireAuth } from '../middleware/auth.js';
import { hashToken, randomToken } from '../security.js';

export const authRouter = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false });
const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(200), companyName: z.string().trim().min(1).max(120) });
const inviteInput = z.object({ email: z.string().email().max(254), name: z.string().trim().min(1).max(120), role: z.enum(['staff', 'driver', 'customer']) });

authRouter.get('/csrf', (req, res) => {
  const token = randomToken(24);
  res.setHeader('Cache-Control', 'no-store');
  res.cookie('zyraviq_csrf', token, { secure: cookieOptions.secure, sameSite: cookieOptions.sameSite, path: '/', httpOnly: false });
  res.json({ csrfToken: token });
});

authRouter.post('/login', loginLimiter, assertSameOrigin, requireCsrf, async (req, res) => {
  const input = credentials.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'Enter a valid company name, email, and password.' });
  const email = input.data.email.trim().toLowerCase();
  const company = await CompanyModel.findOne({ name: input.data.companyName.trim(), status: 'active' }).lean();
  if (!company) return res.status(401).json({ message: 'The sign-in details are incorrect.' });
  const user = await UserModel.findOne({ companyId: company._id, email, status: 'active' }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(input.data.password, user.passwordHash))) return res.status(401).json({ message: 'The sign-in details are incorrect.' });
  const token = randomToken();
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await SessionModel.create({ tokenHash: hashToken(token), companyId: company._id, userId: user._id, expiresAt });
  res.cookie(config.SESSION_COOKIE_NAME, token, { ...cookieOptions, expires: expiresAt });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

authRouter.post('/logout', assertSameOrigin, requireCsrf, async (req, res) => {
  const token = req.cookies?.[config.SESSION_COOKIE_NAME];
  if (token) await SessionModel.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie(config.SESSION_COOKIE_NAME, cookieOptions);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  const user = req.auth!;
  res.json({ user: { id: String(user.id), name: user.name, email: user.email, role: user.role } });
});

authRouter.get('/invites', requireAuth, async (req, res) => {
  if (req.auth!.role !== 'admin') return res.status(403).json({ message: 'Only an administrator can view invitations.' });
  const invites = await InviteModel.find({ companyId: req.auth!.companyId }).sort({ createdAt: -1 }).limit(100).select('email name role expiresAt acceptedAt createdAt').lean();
  res.json({ invites });
});

authRouter.post('/invites', requireAuth, assertSameOrigin, requireCsrf, async (req, res) => {
  if (req.auth!.role !== 'admin') return res.status(403).json({ message: 'Only an administrator can invite team members.' });
  const input = inviteInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'Enter a valid name, email, and role.' });
  if (!config.RESEND_API_KEY || !config.EMAIL_FROM) return res.status(503).json({ message: 'Invitation email is not configured. Contact your system administrator.' });
  const email = input.data.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ companyId: req.auth!.companyId, email }).lean();
  if (existing) return res.status(409).json({ message: 'A user with this email already exists.' });
  const rawToken = randomToken();
  const invite = await InviteModel.create({
    companyId: req.auth!.companyId, email, name: input.data.name.trim(), role: input.data.role,
    tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), invitedBy: req.auth!.id,
  });
  const acceptUrl = new URL('/accept-invite', config.WEB_ORIGIN);
  acceptUrl.searchParams.set('token', rawToken);
  try {
    const delivery = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${config.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: config.EMAIL_FROM,
        to: [email],
        subject: 'Your ZYRAVIQ team invitation',
        html: `<p>Hello ${escapeHtml(input.data.name)},</p><p>You have been invited to join the ZYRAVIQ team as ${escapeHtml(input.data.role)}.</p><p><a href="${escapeHtml(acceptUrl.toString())}">Accept your invitation</a></p><p>This invitation expires in 48 hours.</p>`,
      }),
    });
    if (!delivery.ok) throw new Error(`Email provider returned ${delivery.status}`);
  } catch {
    await InviteModel.deleteOne({ _id: invite._id, companyId: req.auth!.companyId });
    return res.status(502).json({ message: 'The invitation could not be delivered. Try again later.' });
  }
  res.status(201).json({ inviteId: String(invite._id), email, role: invite.role, expiresAt: invite.expiresAt, delivery: 'sent' });
});

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

authRouter.post('/invites/accept', assertSameOrigin, requireCsrf, async (req, res) => {
  const input = z.object({ token: z.string().min(32).max(200), password: z.string().min(12).max(200) }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: 'The invitation or password is invalid.' });
  const invite = await InviteModel.findOneAndUpdate(
    { tokenHash: hashToken(input.data.token), acceptedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { acceptedAt: new Date() } },
    { new: false, includeResultMetadata: false },
  );
  if (!invite) return res.status(400).json({ message: 'This invitation is invalid or has expired.' });
  const duplicate = await UserModel.findOne({ companyId: invite.companyId, email: invite.email }).lean();
  if (duplicate) return res.status(409).json({ message: 'An account with this email already exists.' });
  const passwordHash = await bcrypt.hash(input.data.password, 12);
  const user = await UserModel.create({ companyId: invite.companyId, name: invite.name, email: invite.email, role: invite.role, passwordHash, status: 'active' });
  const token = randomToken();
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await SessionModel.create({ tokenHash: hashToken(token), companyId: user.companyId, userId: user._id, expiresAt });
  res.cookie(config.SESSION_COOKIE_NAME, token, { ...cookieOptions, expires: expiresAt });
  res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
