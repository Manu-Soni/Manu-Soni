// Shared description of the README: used for README.md (<picture> switching) and for the local preview.
export function cardList(config) {
  const cards = [
    { name: 'header', alt: `${config.name} – ${config.role} ${config.location}`, width: '100%' },
    { name: 'about', alt: 'About me as a git log', width: '100%' },
    { name: 'stack', alt: 'Technology stack: ' + config.stack.map((s) => s.name).join(', '), width: '100%' },
    { name: 'stats', alt: 'GitHub stats: commits, pull requests, issues, stars and repositories', width: '49%', pair: 1 },
    { name: 'languages', alt: 'Languages by share of code', width: '49%', pair: 2 },
    { name: 'streak', alt: 'Contribution graph with total contributions, current streak and longest streak', width: '100%' },
    { name: 'projects', alt: 'Projects', width: '100%' },
  ];
  config.projects.forEach((p, i) => cards.push({ name: `project-${i + 1}`, alt: `Project ${p.name}: ${p.description}`, width: '49%', href: p.url, pair: 1 + (i % 2) }));
  config.links.forEach((l) => cards.push({ name: `link-${l.name.toLowerCase()}`, alt: `${l.name} link`, width: '23%', href: l.url, link: true }));
  cards.push({ name: 'footer', alt: 'git push origin main – Everything up-to-date', width: '100%' });
  return cards;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// imgHtml(card) returns the <picture>/<img> markup for one card.
export function buildBody(config, imgHtml) {
  const cards = cardList(config);
  const out = [];
  let i = 0;
  while (i < cards.length) {
    const c = cards[i];
    // gather runs of cards that share a row
    let j = i;
    while (j + 1 < cards.length && cards[j + 1].width === c.width && c.width !== '100%' && (c.link ? cards[j + 1].link : !cards[j + 1].link)
      && (c.pair ? (cards[j + 1].pair && cards[j + 1].pair !== cards[j].pair) : true)
      && (c.link || (j - i) < 1)) j++;
    const row = cards.slice(i, j + 1).map((k) => {
      const img = imgHtml(k);
      return k.href ? `<a href="${esc(k.href)}">${img}</a>` : img;
    });
    out.push(`<p align="center">\n${row.join('\n')}\n</p>`);
    i = j + 1;
  }
  return out.join('\n\n');
}
