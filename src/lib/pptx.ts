// Reads slide text from a .pptx (a zip of XML) with the browser's own decompressor.
const MAX_XML = 5_000_000;

async function unzip(buf: ArrayBuffer) {
  const v = new DataView(buf), bytes = new Uint8Array(buf), dec = new TextDecoder();
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('The PPTX file is damaged.');
  const files = new Map<string, () => Promise<string>>();
  let p = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files.set(name, async () => {
      if (full > MAX_XML) throw new Error('The PPTX content is too large.');
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const data = bytes.slice(start, start + size);
      if (method === 0) return dec.decode(data);
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    });
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return files;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e: string) =>
  e[0] === '#' ? String.fromCodePoint(Number('0' + e.slice(1))) : entities[e] ?? m);
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '';

/** Text per slide, in the order the slides are presented. */
export async function readPptx(buf: ArrayBuffer, maxSlides: number): Promise<string[]> {
  const files = await unzip(buf);
  const read = async (name: string) => {
    const f = files.get(name);
    if (!f) throw new Error('This is not a valid PPTX file.');
    return f();
  };
  const rels = new Map((await read('ppt/_rels/presentation.xml.rels')).match(/<Relationship\s[^>]*>/g)
    ?.map(t => [attr(t, 'Id'), attr(t, 'Target').replace(/^\/?(ppt\/)?/, 'ppt/')]));
  const ids = (await read('ppt/presentation.xml')).match(/<p:sldId\s[^>]*>/g) ?? [];
  if (ids.length > maxSlides) throw new Error(`Maximum of ${maxSlides} slides only.`);
  return Promise.all(ids.map(async t => {
    const xml = await read(rels.get(attr(t, 'r:id')) ?? '');
    return xml.split('</a:p>')
      .map(par => decode([...par.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]).join('')).trim())
      .filter(Boolean).join('\n');
  }));
}
