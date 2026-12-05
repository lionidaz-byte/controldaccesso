import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const vercelPreview = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i;
const lanHost = /^(?:localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

export const config = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'vigia-dev-secret-cambia-esto',
  jwtExpiresIn: '12h',
  clientOrigins: origins,
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS !== 'false',
  timeZone: process.env.TIME_ZONE || 'America/Mexico_City',
  seed: process.env.SEED !== 'false',
  vercel: process.env.VERCEL === '1'
};

export const usingDefaultSecret = !process.env.JWT_SECRET;

function isLanOrigin(origin) {
  try {
    const url = new URL(origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') && lanHost.test(url.hostname);
  } catch {
    return false;
  }
}

export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '');
  if (config.clientOrigins.includes(normalized)) return true;
  if (!config.vercel && isLanOrigin(normalized)) return true;
  return config.allowVercelPreviews && vercelPreview.test(normalized);
}
