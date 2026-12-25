PAGES.home = { label: 'Home', short: 'Home', icon: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', render: () =>
  card('', row(mascot(84) + '<div><h2>Mabuhay, Juan!</h2><p>Ready ka na bang mag-aral today?</p></div>') + row('<span class="chip">Tasks 3/5</span><span class="chip">Study streak: 4 days</span><span class="chip">Offline ready</span>'), 'wide') +
  timerCard() + taskCard() };
