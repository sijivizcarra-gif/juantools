// Prints new keys for push reminders. Paste them into Vercel; never commit or share them.
const b64 = b => Buffer.from(b).toString('base64url');
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
console.log('VAPID_PUBLIC_KEY=' + b64(await crypto.subtle.exportKey('raw', pair.publicKey)));
console.log('VAPID_PRIVATE_KEY=' + (await crypto.subtle.exportKey('jwk', pair.privateKey)).d);
console.log('PUSH_CRON_SECRET=' + b64(crypto.getRandomValues(new Uint8Array(32))));
