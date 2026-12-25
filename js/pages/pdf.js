PAGES.pdf = { label: 'PDF Tools', short: 'PDF', icon: 'M6 2h9l5 5v15H6zM14 2v6h6', render: () =>
  card('PDF Utilities', row(btn('Image to PDF', true) + btn('Merge') + btn('Split')) + '<button type="button" class="drop">Choose files</button><p>Files stay on your device.</p>') +
  card('Word counter', '<textarea rows="6" aria-label="Text"></textarea><p>0 words, 0 characters, 0 min read</p>') };
