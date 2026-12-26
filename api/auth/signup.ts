import { withAuth } from '../_lib/auth.js';
import { normalizeEmail, throttleSend } from '../_lib/device.js';
import { readJson, json } from '../_lib/security.js';
import { supabaseAuth } from '../_lib/supabase.js';

const handler = withAuth(['POST'], async (request) => {
  const body = await readJson(request);
  if (!body) return json(400, { error: 'A valid JSON request is required.' });
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  if (!email || password.length < 8 || new TextEncoder().encode(password).length > 72 || displayName.length > 80) {
    return json(400, { error: 'Check your email, password (8–72 characters), and display name.' });
  }
  if (email.split('@')[0]!.includes('+')) return json(400, { error: 'Email aliases with "+" are not allowed.' });

  await throttleSend(email);
  await supabaseAuth('/auth/v1/signup', {
    method: 'POST',
    body: { email, password, ...(displayName ? { data: { display_name: displayName } } : {}) },
  });
  return json(201, { needsCode: 'signup', email });
});

export default { fetch: handler };
