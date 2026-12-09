import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
const maxBytes = 2048;

export async function readBody(req) {
  if (Number(req.headers['content-length']) > maxBytes) return null;
  // Vercel may have parsed JSON already. The local Node server provides a stream.
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    return Buffer.byteLength(raw) <= maxBytes ? JSON.parse(raw) : null;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += Buffer.byteLength(chunk);
    if (size > maxBytes) return null;
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function requestBucket(req, secret, action = 'signup') {
  // Vercel supplies the original client address. The local server ignores all forwarding headers.
  const ip = process.env.VERCEL === '1' ? req.headers['x-vercel-forwarded-for'] : req.socket?.remoteAddress;
  if (typeof ip !== 'string' || !isIP(ip)) return null;
  const canonical = isIP(ip) === 6 ? new URL('http://[' + ip + ']').hostname : ip;
  const hour = Math.floor(Date.now() / 3600000);
  // Store a rotating shared counter slot, with no IP address or persistent client identifier.
  return createHmac('sha256', secret).update('safari-' + action + '/' + hour + '/' + canonical).digest().readUIntBE(0, 4) % 1048576;
}
