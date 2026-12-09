// The draft reader never records a signature, a child's permission or a purchase.
const base = '/legal-review/v0.5/';
const titles = { A: 'Grown-ups', B: 'Young colorers', C: 'Purchases' };

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action, className) {
  const control = element('button', text, className);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

// Stack the age and product tables by row, keeping the column labels on phones.
function tableRows([headers, ...rows]) {
  const list = element('div', '', 'draft-rows');
  for (const [name, ...values] of rows) {
    const row = element('dl');
    row.append(element('dt', headers[0]), element('dd', name));
    values.forEach((value, i) => row.append(element('dt', headers[i + 1]), element('dd', value)));
    list.append(row);
  }
  return list;
}

function renderText(container, blocks) {
  let section = container;
  let list;
  for (const { kind, text, rows } of blocks) {
    if (kind !== 'bullet') list = undefined;
    if (kind === 'section') {
      section = element('details');
      section.append(element('summary', text));
      container.append(section);
    } else if (kind === 'part') {
      section = container;
      const heading = element('h3', text);
      heading.tabIndex = -1;
      container.append(heading);
    } else if (kind === 'bullet') {
      if (!list) {
        list = element('ul');
        section.append(list);
      }
      list.append(element('li', text));
    } else if (kind === 'table') {
      section.append(tableRows(rows));
    } else if (kind === 'sample' || kind === 'label') {
      section = container;
      const sample = element('p', text, 'draft-' + kind);
      if (kind === 'sample') sample.prepend(element('strong', 'Example only'));
      container.append(sample);
    } else {
      section.append(element('p', text, 'draft-' + kind));
    }
  }
}

export function createReader(container, { close, allowPurchases }) {
  const header = element('header', '', 'draft-header');
  const top = element('div', '', 'draft-top');
  const mark = element('img');
  mark.src = '/assets/logo.png';
  mark.alt = 'Color Safari';
  top.append(mark, element('span', 'Draft 0.5 · For review only'));
  if (close) top.append(button('Close', close, 'draft-close'));
  const nav = element('nav');
  nav.setAttribute('aria-label', 'Choose agreement');
  header.append(top, nav);
  const article = element('article', '', 'draft-copy');
  article.tabIndex = -1;
  article.setAttribute('aria-label', 'Agreement text');
  container.replaceChildren(header, article);
  let docs;
  let revision = 0;

  async function open(letter) {
    if (!Object.hasOwn(titles, letter) || (letter === 'C' && !allowPurchases())) letter = 'A';
    const request = ++revision;
    nav.replaceChildren();
    for (const [key, name] of Object.entries(titles)) {
      if (key === 'C' && !allowPurchases()) continue;
      const option = button(name, () => open(key));
      option.dataset.letter = key;
      option.setAttribute('aria-pressed', String(key === letter));
      nav.append(option);
    }
    article.replaceChildren(element('p', 'Opening draft…'));
    try {
      if (!docs) {
        const response = await fetch(base + 'agreements.json', { cache: 'no-store' });
        if (!response.ok) throw new Error('No review copy');
        docs = await response.json();
      }
      if (revision !== request) return;
      const doc = docs[letter];
      const heading = element('h2', doc.title);
      heading.tabIndex = -1;
      const download = element('a', 'Download PDF');
      download.href = base + letter + '-0.5.pdf';
      download.download = 'Color-Safari-' + letter + '-0.5.pdf';
      const tools = element('div', '', 'draft-tools');
      const expand = button('Expand all', () => {
        const sections = [...article.querySelectorAll('details')];
        const next = sections.some(item => !item.open);
        for (const item of sections) item.open = next;
        updateExpand();
      });
      function updateExpand() {
        expand.textContent = article.querySelector('details:not([open])') ? 'Expand all' : 'Collapse all';
      }
      tools.append(download, expand);
      if (letter === 'B') {
        tools.append(button('Kid-sized version', () => {
          const part = article.querySelector('h3:last-of-type');
          part.focus({ preventScroll: true });
          part.scrollIntoView({ block: 'start' });
        }));
      }
      const note = element('aside', 'These draft terms are not in effect. Brackets mark open decisions. Reading this preview does not give consent or start a purchase.');
      article.replaceChildren(heading, note, tools);
      renderText(article, doc.blocks);
      for (const section of article.querySelectorAll('details')) section.addEventListener('toggle', updateExpand);
      const missing = letter === 'B' ? 'The Privacy Notice and Direct Notice to Parents are still being prepared.' : 'The Privacy Notice is still being prepared.';
      article.append(element('p', missing, 'draft-notices'));
      article.append(button('Back to top ↑', () => {
        article.scrollTop = 0;
        heading.focus({ preventScroll: true });
      }, 'draft-return'));
      article.scrollTop = 0;
      heading.focus({ preventScroll: true });
    } catch {
      if (request !== revision) return;
      article.replaceChildren(element('p', 'This draft could not be opened.'), button('Try again', () => open(letter)));
    }
  }
  return { open, stop() { revision++; } };
}
