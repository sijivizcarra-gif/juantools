import { SupabaseError, supabaseAuth } from './supabase.js';

// Stateless: signed cookies lang, walang device table na kakain ng database.
const DEVICE = '__Host-jt_device';
const PENDING = '__Host-jt_pending';
const env = (globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } }).process?.env;

async function sign(value: string): Promise<string> {
  const secret = env?.DEVICE_SECRET?.trim();
  if (!secret || secret.length < 32) throw new SupabaseError(503);
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, bytes.encode(value));
  return Array.from(new Uint8Array(mac), n => n.toString(16).padStart(2, '0')).join('');
}

function read(request: Request, name: string): string {
  const found = (request.headers.get('cookie') ?? '').split(';').map(p => p.trim()).find(p => p.startsWith(name + '='));
  return found?.slice(name.length + 1) ?? '';
}

function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const cookie = (name: string, value: string, maxAge: number) =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

// Isang cookie kada account (suffix), para puwede ang shared na phone.
const deviceName = async (email: string) => `${DEVICE}_${(await sign('name:' + email)).slice(0, 12)}`;

export const isKnownDevice = async (request: Request, email: string) =>
  same(read(request, await deviceName(email)), await sign('device:' + email));
export async function trustDevice(headers: Headers, email: string): Promise<void> {
  headers.append('set-cookie', cookie(await deviceName(email), await sign('device:' + email), 60 * 60 * 24 * 180));
}

/** Patunay na tama na ang password bago humingi ng device code. */
export async function setPending(headers: Headers, email: string): Promise<void> {
  const expires = Date.now() + 10 * 60_000;
  headers.append('set-cookie', cookie(PENDING, `${expires}.${await sign(`pending:${email}:${expires}`)}`, 600));
}
export async function hasPending(request: Request, email: string): Promise<boolean> {
  const [expires = '', mac = ''] = read(request, PENDING).split('.');
  return Number(expires) > Date.now() && same(mac, await sign(`pending:${email}:${expires}`));
}
export const clearPending = (headers: Headers) => headers.append('set-cookie', cookie(PENDING, '', 0));

export async function throttle(key: string, max: number, seconds: number): Promise<void> {
  const allowed = await supabaseAuth<boolean>('/rest/v1/rpc/auth_throttle', {
    method: 'POST',
    body: { p_key: await sign('throttle:' + key), p_max: max, p_seconds: seconds },
  });
  if (allowed !== true) throw new SupabaseError(429);
}

export async function throttleSend(email: string): Promise<void> {
  await throttle('wait:' + email, 1, 60);
  await throttle('hour:' + email, 5, 3600);
}

export function normalizeEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '';
  const [name = '', domain] = email.split('@');
  return domain === 'gmail.com' || domain === 'googlemail.com' ? `${name.replace(/\./g, '')}@gmail.com` : email;
}
