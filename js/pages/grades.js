const field = name => `<input inputmode="decimal" aria-label="${name}" placeholder="${name}">`;
PAGES.grades = { label: 'GWA & Grade Calculator', short: 'GWA', icon: 'M5 2h14v20H5zM8 6h8M8 11h2M14 11h2M8 16h2M14 16h2', render: () =>
  card('Grade & GWA', row(btn('1.00–5.00') + btn('4.00') + btn('Percent')) + '<p class="big">1.60</p><p>Target: 1.50 GWA</p>' + field('Subject') + field('Units') + field('Grade') + btn('Add subject', true)) +
  card('Target finals score', field('Class standing') + field('Finals weight (%)') + field('Target grade') + btn('Compute', true)) };
