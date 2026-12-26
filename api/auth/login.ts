import { sessionResponse, withAuth } from '../_lib/auth.js';
import { isKnownDevice, normalizeEmail, setPending, throttle, throttleSend } from '../_lib/device.js';
import { readJson, json } from '../_lib/security.js';
import { SupabaseError, supabaseAuth, type SupabaseAuthResult } from '../_lib/supabase.js';

const handler = withAuth(['POST'], async (request) => {
  const body = await readJson(request);
  if (!body) return json(400, { error: 'A valid JSON request is required.' });
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password || password.length > 72) return json(400, { error: 'Enter a valid email and password.' });

  await throttle('login:' + email, 10, 600);
  let result: SupabaseAuthResult;
  try {
    result = await supabaseAuth<SupabaseAuthResult>('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email, password },
    });
  } catch (error) {
    if (error instanceof SupabaseError && error.code === 'email_not_confirmed') {
      // Frontend: tawagin ang /api/auth/code {action:'resend', type:'signup'}
      return json(403, { needsCode: 'signup', email, error: 'Please confirm your email first.' });
    }
    throw error;
  }
  if (await isKnownDevice(request, email)) return sessionResponse(result);

  // Bagong device: itapon ang session at magpadala ng code.
  await supabaseAuth('/auth/v1/logout?scope=local', { method: 'POST', accessToken: result.access_token });
  const headers = new Headers();
  await setPending(headers, email);
  try {
    await throttleSend(email);
    await supabaseAuth('/auth/v1/otp', { method: 'POST', body: { email, create_user: false } });
  } catch (error) {
    if (!(error instanceof SupabaseError && error.status === 429)) throw error;
  }
  return json(200, { needsCode: 'device', email }, headers);
});

export default { fetch: handler };
