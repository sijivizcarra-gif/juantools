/** Server-only Supabase Auth REST client. Never put these values in VITE_ variables. */
export type SupabaseUser = {
  id: string;
  email?: string;
  created_at?: string;
  user_metadata?: Record<string, unknown>;
};

export type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
  user?: SupabaseUser;
};

export type SupabaseAuthResult = {
  user?: SupabaseUser;
  session?: SupabaseSession;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  id?: string;
  email?: string;
  created_at?: string;
  user_metadata?: Record<string, unknown>;
};

const env = (globalThis as typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
}).process?.env;

function config() {
  const raw = env?.SUPABASE_URL?.trim() ?? '';
  const url = URL.canParse(raw) ? new URL(raw).origin : '';
  const anonKey = env?.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey || !/^https:\/\//i.test(url)) return null;
  return { url, anonKey };
}

export class SupabaseError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code = '') {
    super('Supabase request failed');
    this.status = status;
    this.code = code;
    this.name = 'SupabaseError';
  }
}

export async function supabaseAuth<T>(
  path: string,
  options: { method?: string; body?: unknown; accessToken?: string; prefer?: string } = {},
): Promise<T> {
  const settings = config();
  if (!settings) throw new SupabaseError(503);

  const headers = new Headers({
    apikey: settings.anonKey,
    'content-type': 'application/json',
  });
  if (options.prefer) headers.set('prefer', options.prefer);
  if (options.accessToken) headers.set('authorization', `Bearer ${options.accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${settings.url}${path}`, {
      method: options.method ?? 'GET',
      headers,
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new SupabaseError(502);
  }

  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { error_code?: unknown } | null;
    throw new SupabaseError(response.status, typeof detail?.error_code === 'string' ? detail.error_code : '');
  }
  const text = await response.text(); // 201/204 ay walang laman
  return (text ? JSON.parse(text) : undefined) as T;
}
