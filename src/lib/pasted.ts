/** Inaayos ang reply na galing sa chat app: code fence, "\[" ng markdown, curly quotes at kakaibang space.
 *  Laging object ang ibinabalik: ang hubad na array [ {...} ] ay binabalot bilang {"items":[...]}. */
export function cleanPasted(reply: string): string {
  const plain = reply.replace(/^[ \t]*```[\w-]*[ \t]*$/gm, '').replace(/\u00a0/g, ' ');
  const list = plain.search(/\[\s*\\?\{/), object = plain.indexOf('{');
  const bare = list >= 0 && (object < 0 || list < object);
  const body = bare ? plain.slice(list, plain.lastIndexOf(']') + 1) : plain.slice(object, plain.lastIndexOf('}') + 1);
  const curly = !body.includes('"');
  const text = curly ? body.replace(/[“”]/g, '"') : body;
  let out = '', inside = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!, next = text[i + 1] ?? '';
    if (c === '\\') {
      // sa labas ng string, o bago ang _ * # : escape lang ito ng markdown
      if (!inside || '_*#'.includes(next)) continue;
      out += c + next; i++; continue;
    }
    if (c === '"') inside = !inside;
    out += c;
  }
  const done = out.replace(/,\s*([\]}])/g, '$1');
  return bare ? `{"items":${done}}` : done;
}

/** Naputol ba ang reply: may bracket o string na hindi naisara. */
export function looksTruncated(reply: string): boolean {
  const start = reply.search(/[[{]/);
  if (start < 0) return false;
  const text = reply.includes('"') ? reply : reply.replace(/[“”]/g, '"');
  let depth = 0, inside = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inside) { if (c === '\\') i++; else if (c === '"') inside = false; }
    else if (c === '"') inside = true;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && --depth === 0) return false;
  }
  return depth > 0;
}

/** Inaayos ang double quote sa LOOB ng string (hal. "explanation": "the word "x" means") bago i-parse.
 *  Ang quote na sinusundan ng , : } ] o dulo ng text ang totoong pagsara. */
export function repairQuotes(json: string): string {
  let out = '', inside = false;
  for (let i = 0; i < json.length; i++) {
    const c = json[i]!;
    if (!inside) { if (c === '"') inside = true; out += c; continue; }
    if (c === '\\') { out += c + (json[i + 1] ?? ''); i++; continue; }
    if (c !== '"') { out += c; continue; }
    let j = i + 1;
    while (j < json.length && /\s/.test(json[j]!)) j++;
    const next = json[j];
    if (next === undefined || ',:}]'.includes(next)) { inside = false; out += c; }
    else out += '\\"';
  }
  return out;
}

/** Bawat object sa "items" array, isa-isa, kahit may sirang object sa gitna. */
export function itemObjects(json: string): string[] {
  const at = json.indexOf('"items"');
  if (at < 0) return [];
  const open = json.indexOf('[', at);
  if (open < 0) return [];
  const out: string[] = [];
  let depth = 0, inside = false, start = -1;
  for (let k = open + 1; k < json.length; k++) {
    const c = json[k];
    if (inside) { if (c === '\\') k++; else if (c === '"') inside = false; continue; }
    if (c === '"') inside = true;
    else if (c === '{') { if (depth === 0) start = k; depth++; }
    else if (c === '}') { depth--; if (depth === 0 && start >= 0) { out.push(json.slice(start, k + 1)); start = -1; } }
    else if (c === ']' && depth === 0) break;
  }
  return out;
}
