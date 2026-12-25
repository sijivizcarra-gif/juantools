function show() {
  const key = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
  document.getElementById('view').innerHTML = PAGES[key].render();
  document.querySelectorAll('.menu').forEach(nav => {
    const small = nav.classList.contains('tabs');
    nav.innerHTML = Object.entries(PAGES).map(([k, p]) => `<a href="#${k}"${k === key ? ' aria-current="page"' : ''}>${icon(p.icon)}<span>${small ? p.short : p.label}</span></a>`).join('');
  });
  scrollTo(0, 0);
}
document.querySelectorAll('[data-brand]').forEach(e => e.innerHTML = mascot(40) + 'JuanTools');
document.querySelectorAll('[data-juan]').forEach(e => e.innerHTML = mascot(e.dataset.juan));
document.getElementById('theme').onclick = () => {
  const r = document.documentElement;
  r.dataset.theme = r.dataset.theme === 'dark' ? '' : 'dark';
};
addEventListener('hashchange', show);
show();
