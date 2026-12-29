// Pang-ayos ng larawan bago i-OCR at ng text pagkatapos.

/** Grayscale at pinalakas na contrast. Kapag `binary`, itim at puti lang (Otsu). Binabago ang mismong array. */
export function enhance(px: Uint8ClampedArray, binary = false): void {
  const gray = new Uint8Array(px.length / 4), count = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) count[gray[i] = Math.round(0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!)]!++;
  const at = (share: number) => { let seen = 0; for (let v = 0; v < 256; v++) if ((seen += count[v]!) >= gray.length * share) return v; return 255; };
  // halos puro puti ang karamihan ng page, kaya maliit na bahagi lang ang itinuturing na pinakamadilim
  const low = at(0.005), high = Math.max(low + 1, at(0.95));
  let cut = 128;
  if (binary) {
    let total = 0, sum = 0, n = 0, best = -1;
    for (let v = 0; v < 256; v++) total += v * count[v]!;
    for (let v = 0; v < 255; v++) {
      n += count[v]!; sum += v * count[v]!;
      if (!n || n === gray.length) continue;
      const diff = sum / n - (total - sum) / (gray.length - n), score = n * (gray.length - n) * diff * diff;
      if (score > best) { best = score; cut = v; }
    }
  }
  for (let i = 0; i < gray.length; i++) {
    const v = binary ? (gray[i]! > cut ? 255 : 0) : ((gray[i]! - low) * 255) / (high - low);
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
  }
}

/** Tinatanggal ang kalat ng OCR: putol na salita at mga linyang puro simbolo. */
export function cleanOcr(text: string): string {
  return text
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')
    .split('\n')
    .filter(line => {
      const s = line.replace(/\s/g, '');
      if (!s) return true;
      const good = s.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
      return /[=+×÷√∫∑<>≤≥]/.test(s) ? good > 0 : good / s.length >= 0.5;
    })
    .join('\n');
}
