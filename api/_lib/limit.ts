// Pang-araw-araw na limit ng AI (kada request; 1 quiz = mga 1–5 requests).
import { currentUser } from './auth.js';
import { throttle } from './device.js';
import { originIsAllowed, safeAuthError, json } from './security.js';

export async function aiLimit(request: Request): Promise<Response | null> {
  if (!originIsAllowed(request)) return json(403, { error: 'Request not allowed.' });
  const user = await currentUser(request).catch(() => null); // walang login = guest
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  try {
    if (user) await throttle('ai:user:' + user.id, 60, 86_400);
    else await throttle('ai:ip:' + ip, 25, 86_400);
    await throttle('ai:all', 500, 86_400);
    return null;
  } catch (error) {
    return (error as { status?: number }).status === 429
      ? json(429, { error: 'Daily AI limit reached. Try again tomorrow, or use Copy-paste mode.' })
      : safeAuthError(error);
  }
}
