// Report o idea mula sa naka-log in. Ang limit ay nasa database (submit_feedback).
import { getAccessToken, withAuth } from './_lib/auth.js';
import { json } from './_lib/security.js';
import { supabaseAuth } from './_lib/supabase.js';

const ERRORS: Record<string, string> = {
  daily: 'You can send up to 5 messages a day. Try again tomorrow.',
  full: 'The inbox is full. Please try again later.',
  duplicate: 'You already sent this message.',
};

const handler = withAuth(['POST'], async (request) => {
  const accessToken = getAccessToken(request);
  if (!accessToken) return json(401, { error: 'Please log in first.' });
  let body: { kind?: unknown; message?: unknown; page?: unknown; device?: unknown } | null = null;
  try { body = await request.json(); } catch { /* sira ang JSON */ }
  const { kind, message, page, device } = body ?? {};
  const text = typeof message === 'string' ? message.trim() : '';
  if ((kind !== 'problem' && kind !== 'idea') || text.length < 10 || text.length > 1000) return json(400, { error: 'Write 10 to 1000 characters.' });
  const result = await supabaseAuth<string>('/rest/v1/rpc/submit_feedback', {
    method: 'POST', accessToken,
    body: { p_kind: kind, p_message: text, p_page: String(page ?? '').slice(0, 100), p_device: String(device ?? '').slice(0, 200) },
  });
  return result === 'ok' ? json(200, { ok: true }) : json(429, { error: ERRORS[result] ?? 'Could not send.' });
});

export default { fetch: handler };
