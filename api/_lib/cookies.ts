const ACCESS_COOKIE = '__Host-jt_access';
const REFRESH_COOKIE = '__Host-jt_refresh';
const ACCESS_MAX_AGE = 60 * 60;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 60;

function cookieValue(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0 || part.slice(0, index).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(index + 1).trim()); }
    catch { return null; }
  }
  return null;
}

function serialize(name: string, value: string, maxAge: number): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

export function getAccessToken(request: Request): string | null {
  return cookieValue(request.headers.get('cookie'), ACCESS_COOKIE);
}

export function getRefreshToken(request: Request): string | null {
  return cookieValue(request.headers.get('cookie'), REFRESH_COOKIE);
}

export function setSessionCookies(headers: Headers, session: {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
}): void {
  const accessAge = Number.isFinite(session.expires_in)
    ? Math.max(60, Math.min(ACCESS_MAX_AGE * 24, Math.floor(session.expires_in!)))
    : ACCESS_MAX_AGE;
  headers.append('set-cookie', serialize(ACCESS_COOKIE, session.access_token, accessAge));
  headers.append('set-cookie', serialize(REFRESH_COOKIE, session.refresh_token, REFRESH_MAX_AGE));
}

export function clearSessionCookies(headers: Headers): void {
  headers.append('set-cookie', serialize(ACCESS_COOKIE, '', 0));
  headers.append('set-cookie', serialize(REFRESH_COOKIE, '', 0));
}
