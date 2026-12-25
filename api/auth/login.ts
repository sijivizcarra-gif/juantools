import { sessionResponse, withAuth } from '../_lib/auth.js';
import { readJson, json } from '../_lib/security.js';
import { supabaseAuth, type SupabaseAuthResult } from '../_lib/supabase.js';

const handler = withAuth(['POST'], async (request) => {
  const body = await readJson(request);
  if (!body) return json(400, { error: 'A valid JSON request is required.' });
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !password || password.length > 72) {
    return json(400, { error: 'Enter a valid email and password.' });
  }

  const result = await supabaseAuth<SupabaseAuthResult>('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });
  return sessionResponse(result);
});

export default { fetch: handler };
