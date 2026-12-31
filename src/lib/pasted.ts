/** Inaayos ang reply na galing sa chat app: "\[" ng markdown, curly quotes at kakaibang space. */
export function cleanPasted(reply: string): string {
  const body = reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1).replace(/\u00a0/g, ' ');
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
  return out.replace(/,\s*([\]}])/g, '$1');
}
