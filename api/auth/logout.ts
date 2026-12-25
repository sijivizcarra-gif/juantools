import { clearCookiesResponse, getAccessToken, getRefreshToken, supabaseAuth, withAuth } from '../_lib/auth.js';
import type { SupabaseAuthResult } from '../_lib/supabase.js';

const handler = withAuth(['POST'], async (request) => {
  // Itong device lang ang i-logout. Kapag expired na ang access token, i-refresh muna para ma-revoke.
  try {
    let accessToken = getAccessToken(request);
    const refreshToken = getRefreshToken(request);
    if (!accessToken && refreshToken) {
      const result = await supabaseAuth<SupabaseAuthResult>('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: { refresh_token: refreshToken },
      });
      accessToken = result.access_token ?? null;
    }
    if (accessToken) await supabaseAuth<void>('/auth/v1/logout?scope=local', { method: 'POST', accessToken });
  } catch {
    // Kahit hindi maabot ang Supabase, buburahin pa rin ang cookies.
  }
  return clearCookiesResponse();
});

export default { fetch: handler };
