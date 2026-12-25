import { sessionResponse, withAuth } from '../_lib/auth.js';
import { readJson, json } from '../_lib/security.js';
import { supabaseAuth, type SupabaseAuthResult } from '../_lib/supabase.js';

const handler = withAuth(['POST'], async (request) => {
  const body = await readJson(request);
  if (!body) return json(400, { error: 'A valid JSON request is required.' });

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || password.length < 8 || new TextEncoder().encode(password).length > 72
    || displayName.length > 80) {
    return json(400, { error: 'Check your email, password (8–72 characters), and display name.' });
  }

  const result = await supabaseAuth<SupabaseAuthResult>('/auth/v1/signup', {
    method: 'POST',
    body: {
      email,
      password,
      ...(displayName ? { data: { display_name: displayName } } : {}),
    },
  });
  return sessionResponse(result, 201);
});

export default { fetch: handler };
