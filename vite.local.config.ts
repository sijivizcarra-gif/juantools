import { defineConfig, loadEnv, mergeConfig } from 'vite';
import base from './vite.config';

export default mergeConfig(base, defineConfig({ plugins: [{ name: 'local-api', configureServer(server) {
  const env = loadEnv('development', server.config.root, '');
  process.env.AI_KEY ||= env.AI_KEY;
  process.env.AI_URL ||= 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  process.env.AI_MODEL ||= 'gemini-3.8-flash';
  process.env.APP_CODE ||= 'local';
  server.middlewares.use('/api/generate', async (req, res, next) => {
    if (req.method !== 'POST') return next();
    let body = '';
    req.setEncoding('utf8');
    for await (const c of req) body += c;
    let out = Response.json({ error: 'No AI key. Add it to .env.local.' }, { status: 503 });
    if (process.env.AI_KEY) {
      const { POST } = await server.ssrLoadModule('/api/generate.ts');
      // Sa sarili mong phone lang ito, kaya hindi na kailangan ng access code.
      out = await POST(new Request('http://local', { method: 'POST', headers: { 'x-app-code': process.env.APP_CODE! }, body }));
    }
    res.statusCode = out.status;
    res.setHeader('content-type', 'application/json');
    res.end(await out.text());
  });
} }] }));
