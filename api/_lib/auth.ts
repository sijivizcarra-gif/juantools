import { clearSessionCookies, getAccessToken, getRefreshToken, setSessionCookies } from './cookies.js';
import { json, safeAuthError, secureUser, validateRequest } from './security.js';
import { SupabaseError, supabaseAuth, type SupabaseAuthResult, type SupabaseUser } from './supabase.js';

export type AuthHandler = (request: Request) => Promise<Response>;

export function withAuth(methods: string[], action: AuthHandler): AuthHandler {
  return async (request) => {
    const rejected = validateRequest(request, methods);
    if (rejected) return rejected;
    try {
      return await action(request);
    } catch (error) {
      return safeAuthError(error);
    }
  };
}

export function sessionResponse(result: SupabaseAuthResult, status = 200): Response {
  const headers = new Headers();
  // GoTrue's signup response can be a bare user when email confirmation is enabled;
  // login/session responses carry token fields at the top level.
  const session = result.session ?? result;
  const accessToken = session.access_token ?? result.access_token;
  const refreshToken = session.refresh_token ?? result.refresh_token;
  const expiresIn = session.expires_in ?? result.expires_in;
  const user = result.user ?? session.user ?? ('id' in result ? result : undefined);
  if (accessToken && refreshToken) {
    setSessionCookies(headers, {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: expiresIn,
    });
  }
  return json(status, {
    user: secureUser(user),
    needsEmailConfirmation: !accessToken || !refreshToken,
  }, headers);
}

export async function currentUser(request: Request): Promise<SupabaseUser> {
  const accessToken = getAccessToken(request);
  if (!accessToken) throw new SupabaseError(401);
  return await supabaseAuth<SupabaseUser>('/auth/v1/user', { accessToken });
}

export function clearCookiesResponse(status = 200): Response {
  const headers = new Headers();
  clearSessionCookies(headers);
  return json(status, { ok: true }, headers);
}

export function noSessionResponse(): Response {
  return json(401, { error: 'You are not signed in.' });
}

export { getAccessToken, getRefreshToken, supabaseAuth };
