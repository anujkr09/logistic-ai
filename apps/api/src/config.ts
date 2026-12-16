import 'dotenv/config';
import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  WEB_ORIGIN: z.string().url(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.preprocess((value) => value === '' ? undefined : value, z.string().email().optional()),
  SMS_WEBHOOK_URL: z.preprocess((value) => value === '' ? undefined : value, z.string().url().optional()),
  SMS_WEBHOOK_TOKEN: z.string().optional(),
  OPENAI_API_KEY: z.preprocess((value) => value === '' ? undefined : value, z.string().min(1).optional()),
  OPENAI_MODEL: z.string().min(1).default('gpt-6.2-sol'),
  SESSION_COOKIE_NAME: z.string().default('zyraviq_session'),
  INITIAL_ADMIN_SETUP_CODE: z.preprocess((value) => value === '' ? undefined : value, z.string().regex(/^\d{6}$/).optional()),
  INITIAL_ADMIN_SETUP_TOKEN: z.preprocess((value) => value === '' ? undefined : value, z.string().optional()),
});

export const config = Env.parse(process.env);
export const initialAdminSetupCode = config.INITIAL_ADMIN_SETUP_CODE
  ?? (/^\d{6}$/.test(config.INITIAL_ADMIN_SETUP_TOKEN ?? '') ? config.INITIAL_ADMIN_SETUP_TOKEN : undefined);
export const isProduction = config.NODE_ENV === 'production';
if (isProduction && config.SMS_WEBHOOK_URL && new URL(config.SMS_WEBHOOK_URL).protocol !== 'https:') {
  throw new Error('SMS_WEBHOOK_URL must use HTTPS in production.');
}
