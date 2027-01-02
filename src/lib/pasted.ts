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
