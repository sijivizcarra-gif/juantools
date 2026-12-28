import { defineConfig, loadEnv, mergeConfig } from 'vite';
import base from './vite.config';

export default mergeConfig(base, defineConfig({ plugins: [{ name: 'local-api', configureServer(server) {
  const env = loadEnv('development', server.config.root, '');
  process.env.AI_KEY ||= env.AI_KEY;
  for (const name of ['AI_KEY_MATH', 'AI_KEY_CARDS', 'AI_KEY_QUIZ']) process.env[name] ||= env[name];
  process.env.AI_URL ||= 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  process.env.AI_MODEL ||= 'gemini-3.8-flash';
  process.env.APP_CODE ||= 'local';
  process.env.SUPABASE_URL ||= env.SUPABASE_URL;
  process.env.SUPABASE_ANON_KEY ||= env.SUPABASE_ANON_KEY;
  process.env.DEVICE_SECRET ||= env.DEVICE_SECRET;

  server.middlewares.use('/api/generate', async (req, res, next) => {
    if (req.method !== 'POST') return next();
    let body = '';
    req.setEncoding('utf8');
    for await (const c of req) body += c;
    let out = Response.json({ error: 'No AI key. Add it to .env.local.' }, { status: 503 });
    if (process.env.AI_KEY || process.env.AI_KEY_MATH || process.env.AI_KEY_CARDS || process.env.AI_KEY_QUIZ) {
      process.env.LOCAL_DEV = '1';
      const { POST } = await server.ssrLoadModule('/api/generate.ts');
      // Sa sarili mong phone lang ito, kaya walang daily limit.
      out = await POST(new Request('http://local', { method: 'POST', body }));
    }
    res.statusCode = out.status;
    res.setHeader('content-type', 'application/json');
    res.end(await out.text());
  });

  // Local adapter for the same api/auth/*.ts handlers used by Vercel.
  server.middlewares.use(async (req, res, next) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    const match = pathname.match(/^\/api\/(auth\/(?:signup|login|logout|me|refresh|code)|sync)\/?$/);
    if (!match) return next();

    const method = (req.method ?? 'GET').toUpperCase();
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers.set(name, value);
      else if (Array.isArray(value)) headers.set(name, value.join(', '));
    }

    let body: string | undefined;
    if (method !== 'GET' && method !== 'HEAD') {
      body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (new TextEncoder().encode(body).byteLength > (match[1] === 'sync' ? 101_000 : 8192)) {
          res.statusCode = 413;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Request body is too large.' }));
          return;
        }
      }
    }

    try {
      const module = await server.ssrLoadModule(`/api/${match[1]}.ts`);
      const host = typeof req.headers.host === 'string' ? req.headers.host : 'localhost:5173';
      const request = new Request(`http://${host}${req.url ?? '/'}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body }),
      });
      const out: Response = await module.default.fetch(request);
      res.statusCode = out.status;
      out.headers.forEach((value, name) => {
        if (name.toLowerCase() !== 'set-cookie') res.setHeader(name, value);
      });
      const cookies = (out.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.();
      if (cookies?.length) res.setHeader('set-cookie', cookies);
      else if (out.headers.has('set-cookie')) res.setHeader('set-cookie', out.headers.get('set-cookie')!);
      res.end(await out.text());
    } catch {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Local authentication handler failed to load.' }));
    }
  });
} }] }));
