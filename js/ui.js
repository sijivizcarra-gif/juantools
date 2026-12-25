const PAGES = {};
const card = (title, body, cls = '') => `<section class="card ${cls}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
const btn = (label, main) => `<button type="button"${main ? ' class="main"' : ''}>${label}</button>`;
const row = (body, cls = '') => `<div class="row ${cls}">${body}</div>`;
const task = (label, tag = '', done) => `<label class="task"><input type="checkbox"${done ? ' checked' : ''}>${label}<span>${tag}</span></label>`;
const icon = d => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const timerCard = () => card('Pomodoro Timer', '<div class="ring"><b>25:00</b></div>' + row(btn('Start', true) + btn('Pause') + btn('Reset'), 'center') + row(btn('Pomodoro 25m') + btn('Short 5m') + btn('Long 15m'), 'center') + row('Ambient: ' + btn('Lo-Fi') + btn('Rain'), 'center'));
const taskCard = () => card('Today’s Tasks', task('Read Chapter 3 RRL', '', true) + task('Outline thesis intro', 'High') + task('Practice math quiz', 'Medium') + '<input aria-label="New task" placeholder="+ Add new task"><p><b>Exam countdown:</b> Midterms in 3 days</p>');
