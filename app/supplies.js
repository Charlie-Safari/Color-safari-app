import { rates } from './pricing.js';

// These illustrations preview the themes. There are no studio swatches yet.
const palettes = [
  { id: 'autumn', name: 'Autumn', isNew: true, description: 'A walk through the woods under a canopy of turning maple leaves.' },
  { id: 'christmas', name: 'Christmas', description: 'Pine boughs, bright ornaments and the shimmer of fresh snow.' },
];

export function createSupplies({ openNeon }) {
  const host = document.getElementById('exchange-supplies');
  host.innerHTML = `
    <section aria-labelledby="supply-palette-heading">
      <h2 id="supply-palette-heading">Color palettes</h2>
      <div class="supply-filters" role="group" aria-label="Filter color palettes">
        ${['New', 'Popular', 'All'].map(label => `
          <button type="button" data-shelf="${label}" aria-pressed="${label === 'All'}" aria-controls="supply-choices">
            <img src="assets/supply-${label.toLowerCase()}.svg" alt="${label}">
          </button>`).join('')}
      </div>
      <div id="supply-choices" aria-live="polite">
        ${palettes.map(palette => `
          <button type="button" data-palette-preview="${palette.id}" class="supply-palette ${palette.id}" aria-haspopup="dialog">
            <img src="assets/supply-${palette.id}.svg" alt="" width="224" height="150" loading="lazy">
            <strong>${palette.name}</strong>
            <span>Coming soon</span>
          </button>`).join('')}
        <p id="supply-empty" hidden>Popular palettes will appear here once artists start using them.</p>
      </div>
    </section>
    <section aria-labelledby="supply-brush-heading">
      <h2 id="supply-brush-heading">Brush packs</h2>
      <button type="button" id="supply-neon" aria-haspopup="dialog">
        <img src="assets/supply-neon.svg" alt="" width="240" height="126" loading="lazy">
        <span>
          <strong>Neon</strong>
          <span>Draw glowing lines in any color.</span>
          <b id="supply-price">${rates.neonRoyals} Royal Coin or ${rates.neonTokens} tokens</b>
          <b id="supply-owned" hidden>Owned</b>
        </span>
        <span class="supply-arrow" aria-hidden="true">›</span>
      </button>
    </section>
    <section aria-labelledby="supply-paper-heading">
      <h2 id="supply-paper-heading">Medium packs</h2>
      <div class="supply-paper">
        <img src="assets/supply-paper.svg" alt="" width="200" height="130" loading="lazy">
        <div>
          <strong>Canvas &amp; paper</strong>
          <p>Use points to change the surface you draw on.</p>
          <b>Coming soon</b>
        </div>
      </div>
    </section>
    <dialog id="supply-detail" aria-labelledby="supply-title" aria-describedby="supply-description supply-availability">
      <img alt="" width="224" height="150">
      <h2 id="supply-title"></h2>
      <p id="supply-description"></p>
      <p id="supply-availability">Coming soon!</p>
      <form method="dialog"><button class="primary" autofocus>Back to palettes</button></form>
    </dialog>`;

  const dialog = host.querySelector('#supply-detail');
  const filters = host.querySelectorAll('[data-shelf]');
  const choices = host.querySelectorAll('[data-palette-preview]');
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      const shelf = filter.dataset.shelf;
      for (const other of filters) other.setAttribute('aria-pressed', String(other === filter));
      choices.forEach((choice, index) => {
        const palette = palettes[index];
        choice.hidden = shelf === 'New' ? !palette.isNew : shelf === 'Popular' && !palette.popular;
      });
      host.querySelector('#supply-empty').hidden = [...choices].some(choice => !choice.hidden);
    });
  }
  choices.forEach((choice, index) => {
    choice.addEventListener('click', () => {
      const palette = palettes[index];
      dialog.className = palette.id;
      dialog.querySelector('img').src = choice.querySelector('img').src;
      dialog.querySelector('h2').textContent = palette.name + ' palette';
      dialog.querySelector('#supply-description').textContent = palette.description;
      dialog.showModal();
    });
  });
  host.querySelector('#supply-neon').addEventListener('click', () => openNeon());

  return {
    close() {
      if (dialog.open) dialog.close();
    },
    setNeonOwned(owned) {
      host.querySelector('#supply-price').hidden = !!owned;
      host.querySelector('#supply-owned').hidden = !owned;
    },
  };
}
