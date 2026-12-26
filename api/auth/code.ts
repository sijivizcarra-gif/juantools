// Iisang function para sa lahat ng code actions (may limit ang dami ng functions sa Vercel Hobby).
import { sessionResponse, withAuth } from '../_lib/auth.js';
import { clearPending, hasPending, normalizeEmail, throttle, throttleSend, trustDevice } from '../_lib/device.js';
import { readJson, json } from '../_lib/security.js';
import { SupabaseError, supabaseAuth, type SupabaseAuthResult } from '../_lib/supabase.js';

const handler = withAuth(['POST'], async (request) => {
  const body = await readJson(request);
  if (!body) return json(400, { error: 'A valid JSON request is required.' });
  const email = normalizeEmail(body.email);
  const { action, type } = body;
  if (!email) return json(400, { error: 'Enter a valid email.' });

  if (action === 'forgot') {
    await throttleSend(email);
    await supabaseAuth('/auth/v1/recover', { method: 'POST', body: { email } });
    return json(200, { needsCode: 'recovery', email });
  }
  if (type !== 'signup' && type !== 'device' && type !== 'recovery') return json(400, { error: 'Unknown code type.' });
  if (type === 'device' && !(await hasPending(request, email))) return json(401, { error: 'Please sign in again.' });

  if (action === 'resend') {
    await throttleSend(email);
    if (type === 'signup') await supabaseAuth('/auth/v1/resend', { method: 'POST', body: { type: 'signup', email } });
    else if (type === 'recovery') await supabaseAuth('/auth/v1/recover', { method: 'POST', body: { email } });
    else await supabaseAuth('/auth/v1/otp', { method: 'POST', body: { email, create_user: false } });
    return json(200, { ok: true });
  }
  if (action !== 'verify') return json(400, { error: 'Unknown action.' });

  const token = typeof body.code === 'string' ? body.code.trim() : '';
  if (!/^\d{6}$/.test(token)) return json(400, { error: 'Enter the 6-digit code.' });
  const password = typeof body.password === 'string' ? body.password : '';
  // Bago i-verify, para hindi masayang ang code.
  if (type === 'recovery' && (password.length < 8 || new TextEncoder().encode(password).length > 72)) {
    return json(400, { error: 'New password must be 8–72 characters.' });
  }

  await throttle('verify:' + email, 5, 600);
  let result: SupabaseAuthResult;
  try {
    result = await supabaseAuth<SupabaseAuthResult>('/auth/v1/verify', {
      method: 'POST', body: { type: type === 'recovery' ? 'recovery' : 'email', email, token },
    });
  } catch (error) {
    if (error instanceof SupabaseError && [400, 401, 403, 422].includes(error.status)) {
      return json(401, { error: 'Wrong or expired code.' });
    }
    throw error;
  }

  if (type === 'recovery') {
    await supabaseAuth('/auth/v1/user', { method: 'PUT', accessToken: result.access_token, body: { password } });
    await supabaseAuth('/auth/v1/logout?scope=others', { method: 'POST', accessToken: result.access_token });
  }
  const response = sessionResponse(result);
  await trustDevice(response.headers, email);
  clearPending(response.headers);
  return response;
});

export default { fetch: handler };
