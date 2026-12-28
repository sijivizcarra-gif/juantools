// The owner's GCash "My QR" (QR Ph, InstaPay). This is what the public QR code says; it holds no password or PIN.
export const MY_QR = '00020101021127830012com.p2pqrpay0111GXCHPHM2XXX02089996440303152170200000006560417DWQM4TK3JDO9M820C5204601653036085802PH5912EN******A C.6008New Leon610412346304123E';
export const PAYEE = 'EN******A C.';
export const MAX_AMOUNT = 50000;

/** CRC-16/CCITT-FALSE, as four hex digits. */
export function crc16(text: string): string {
  let c = 0xffff;
  for (let i = 0; i < text.length; i++) {
    c ^= text.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
const field = (tag: string, value: string) => tag + String(value.length).padStart(2, '0') + value;
/** Tag and value pairs of an EMV QR text. */
export function fields(payload: string): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i + 4 <= payload.length;) {
    const n = Number(payload.slice(i + 2, i + 4));
    out.push([payload.slice(i, i + 2), payload.slice(i + 4, i + 4 + n)]);
    i += 4 + n;
  }
  return out;
}
/** The same QR with the amount filled in (tag 54), marked as a one-time code, with a new checksum. */
export function withAmount(amount: number, payload: string = MY_QR): string {
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT) throw new Error('Invalid amount.');
  const parts = fields(payload).filter(([t]) => t !== '54' && t !== '63').map(([t, v]): [string, string] => [t, t === '01' ? '12' : v]);
  parts.push(['54', amount.toFixed(2)]);
  parts.sort((a, b) => Number(a[0]) - Number(b[0]));
  const body = parts.map(([t, v]) => field(t, v)).join('') + '6304';
  return body + crc16(body);
}
