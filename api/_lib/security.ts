const MAX_BODY_BYTES = 8 * 1024;

export function json(status: number, body: Record<string, unknown>, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
}

/** Mutating requests must carry a same-origin Origin header. GET may omit it. */
export function originIsAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return request.method === 'GET' || request.method === 'HEAD';
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) return null;
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return null;
  try {
    if (!request.body) return null;
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export function secureUser(user: unknown): Record<string, unknown> | null {
  if (!user || typeof user !== 'object') return null;
  const value = user as Record<string, unknown>;
  return {
    id: value.id,
    ...(typeof value.email === 'string' ? { email: value.email } : {}),
    ...(typeof value.created_at === 'string' ? { created_at: value.created_at } : {}),
    ...(value.user_metadata && typeof value.user_metadata === 'object'
      ? { user_metadata: value.user_metadata }
      : {}),
  };
}

export function safeAuthError(error: unknown): Response {
  const status = typeof error === 'object' && error !== null && 'status' in error
    ? Number((error as { status: unknown }).status)
    : 502;
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
  if (code === 'email_not_confirmed') return json(403, { error: 'Please confirm your email first, then sign in.' });
  if (code === 'weak_password') return json(400, { error: 'That password is too weak. Use a longer or less common one.' });
  if (code === 'signup_disabled') return json(403, { error: 'Sign-ups are currently turned off.' });
  if (code === 'user_already_exists' || code === 'email_exists') {
    return json(400, { error: 'Unable to create an account. Try signing in instead.' });
  }
  if (status === 503) return json(503, { error: 'Authentication is not configured on the server.' });
  if (status === 429) return json(429, { error: 'Too many attempts. Please try again later.' });
  if (status === 401 || status === 400 || status === 422) {
    return json(401, { error: 'Unable to authenticate with those credentials.' });
  }
  return json(502, { error: 'Authentication service is temporarily unavailable.' });
}

export function validateRequest(request: Request, methods: string[]): Response | null {
  if (!methods.includes(request.method)) {
    return json(405, { error: 'Method not allowed.' }, { allow: methods.join(', ') });
  }
  if (!originIsAllowed(request)) return json(403, { error: 'Request origin is not allowed.' });
  return null;
}
