const cow = '<svg viewBox="0 0 120 120" width="68" height="68" aria-hidden="true"><path d="M32 50C12 56 0 42 6 22q10 20 32 14ZM88 50c20 6 32-8 26-28q-10 20-32 14Z" fill="#6d5a50"/><path d="M28 58Q8 54 8 68q14 8 24 0ZM92 58q20-4 20 10-14 8-24 0Z" fill="#a9826b"/><rect x="26" y="34" width="68" height="78" rx="34" fill="#a9826b"/><ellipse cx="60" cy="90" rx="29" ry="21" fill="#f3cbb8"/><ellipse cx="50" cy="83" rx="3" ry="4" fill="#9a6255"/><ellipse cx="70" cy="83" rx="3" ry="4" fill="#9a6255"/><path d="M60 8Q86 20 108 42Q60 30 12 42Q34 20 60 8Z" fill="#f0c56e" stroke="#9a6d28" stroke-width="2.5" stroke-linejoin="round"/><circle cx="46" cy="62" r="5" fill="#1e1b2e"/><circle cx="74" cy="62" r="5" fill="#1e1b2e"/><path d="M50 101q10-7 20 0" fill="none" stroke="#1e1b2e" stroke-width="3.5" stroke-linecap="round"/></svg>';

/** JuanTools na kapalit ng confirm() bago mag-delete. */
export function askDelete(title: string, name: string, yes = 'Delete', note = 'This can’t be undone.'): Promise<boolean> {
  const d = document.createElement('dialog');
  d.className = 'jt-confirm';
  d.setAttribute('aria-label', title);
  d.innerHTML = '<form method="dialog"><div class="jt-head"><h3></h3>' + cow + '</div><p></p><div class="jt-actions"><button value="no" autofocus>Cancel</button><button value="yes" class="jt-yes">Delete</button></div></form>';
  d.querySelector('h3')!.textContent = title;
  d.querySelector('p')!.textContent = '“' + name + '” will be removed. ' + note;
  d.querySelector('.jt-yes')!.textContent = yes;
  document.body.append(d);
  d.showModal();
  return new Promise(done => d.addEventListener('close', () => { d.remove(); done(d.returnValue === 'yes'); }, { once: true }));
}
