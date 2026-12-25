import { clearSessionCookies, getRefreshToken, setSessionCookies } from '../_lib/cookies.js';
import { json, safeAuthError } from '../_lib/security.js';
import { supabaseAuth, type SupabaseAuthResult, SupabaseError } from '../_lib/supabase.js';
import { withAuth } from '../_lib/auth.js';

const handler = withAuth(['POST'], async (request) => {
  const refreshToken = getRefreshToken(request);
  if (!refreshToken) {
    const headers = new Headers();
    clearSessionCookies(headers);
    return json(401, { error: 'Your session has expired. Please sign in again.' }, headers);
  }

  try {
    const result = await supabaseAuth<SupabaseAuthResult>('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    if (!result.access_token || !result.refresh_token) throw new SupabaseError(401);
    const headers = new Headers();
    setSessionCookies(headers, {
      access_token: result.access_token,
      refresh_token: result.refresh_token,
      expires_in: result.expires_in,
    });
    return json(200, { user: result.user ? {
      id: result.user.id,
      ...(result.user.email ? { email: result.user.email } : {}),
      ...(result.user.created_at ? { created_at: result.user.created_at } : {}),
      ...(result.user.user_metadata ? { user_metadata: result.user.user_metadata } : {}),
    } : null }, headers);
  } catch (error) {
    if (error instanceof SupabaseError && [400, 401, 403, 422].includes(error.status)) {
      const headers = new Headers();
      clearSessionCookies(headers);
      return json(401, { error: 'Your session has expired. Please sign in again.' }, headers);
    }
    return safeAuthError(error);
  }
});

export default { fetch: handler };
