import { rates } from './pricing.js';

// Preview copy and illustrations only. These never enter the offer or tool registries.
const palettes = [
  { id: 'autumn', name: 'Autumn', isNew: true, image: 'supply-autumn.svg', description: 'A walk through the woods under a canopy of turning maple leaves.' },
  { id: 'christmas', name: 'Christmas', image: 'supply-christmas.svg', description: 'Pine boughs, bright ornaments and the shimmer of fresh snow.' },
  { id: 'beach-finds', name: 'Beach Finds', isNew: true, description: 'Draw a trail of shells, shark teeth and sea glass. Tuck a broken compass, a tiny crab or lost treasure into the sand.' },
  { id: 'metallic', name: 'Metallic Paint', isNew: true, description: 'Give a crown a glint of gold or paint a river in ribbons of silver and copper.' },
  { id: 'charcoal', name: 'Charcoal Shades', isNew: true, description: 'Build up shadows from a haze of soft gray to the deepest charcoal.' },
  { id: 'lava', name: 'Lava Rock', isNew: true, description: 'A volcanic palette inspired by the rocks of Hawaiʻi, Mount Vesuvius near Pompeii and Yellowstone.' },
  { id: 'animal', name: 'Animal Prints', isNew: true, description: 'Fill a sky with cartoon cheetah spots, grow leopard-print grass or run a zebra-striped river through the page. Try tiger stripes on an alligator and scales on a tiger.' },
  { id: 'real', name: 'Animal Prints · Real', isNew: true, description: 'A photographic take on Animal Prints. Pick a close-up of fur, alligator scales or elephant skin to fill a shape with real texture.' },
];

const brushes = [
  { id: 'metallic-foil', name: 'Metallic Foil', description: 'Give any closed shape a textured shine with Gold, Copper or Silver Foil. Use it with Fill.', comingSoonOnly: true },
  { id: 'chalk', name: 'Chalk', description: 'Sketch a sidewalk mural in soft, dusty strokes with a little grit around the edges.' },
  { id: 'spray', name: 'Spray Paint', description: 'Paint a bold mural with a mist of color around every line. Pair it with the neighborhood court’s brick wall.' },
  { id: 'airbrush', name: 'Airbrush', description: 'Layer fine mists of color to blend a sunset or give a bubble a soft, glowing edge.' },
  { id: 'wax', name: 'Dripping Wax', description: 'Draw with melted wax and let colorful drops trail down the page.' },
];

export const upcomingSurfaces = [
  { id: 'canvas', name: 'Woven Canvas', description: 'Lay down broad strokes on stretched canvas and let the woven threads peek through.' },
  { id: 'watercolor', name: 'Watercolor Paper', description: 'A textured sheet for watery washes, soft edges and pools of color.' },
  { id: 'cotton', name: 'Soft Cotton Paper', description: 'A classic, soft cotton sheet with a fine grain for gentle pencil shading.' },
  { id: 'stone', name: 'Roman Stone', tool: 'Chisel', description: 'Chisel a pattern into a slab of Roman stone. The carved grooves catch the light.' },
  { id: 'wood', name: 'Bark-Edged Wood', tool: 'Woodburning iron', description: 'Choose a light or dark cut of wood with the bark still around the edge. Trace your design into the polished grain with a woodburning iron.' },
  { id: 'sand', name: 'Beach Sand', tool: 'Giant stick', description: 'Carve lines in white sand by the ocean with a giant stick. The grooves make the drawing, with no paint needed.' },
  { id: 'court', name: 'Neighborhood Court', tool: 'Spray paint', description: 'Turn the brick wall by the neighborhood basketball court and playground into a spray-painted mural.' },
  { id: 'field', name: 'Baseball Field', tool: 'Lawn mower', description: 'Steer a lawn mower around the outfield. Every turn leaves a stripe in the grass, and the stripes become your picture.' },
];

function previewCard(item) {
  let art;
  if (item.id === 'metallic-foil') {
    art = `<div class="foil-samples" aria-hidden="true">
      <i data-foil-finish="gold"></i><i data-foil-finish="copper"></i><i data-foil-finish="silver"></i>
    </div>`;
  } else if (item.image) {
    art = `<img src="assets/${item.image}" alt="" width="224" height="150" loading="lazy">`;
  } else {
    art = `<svg viewBox="0 0 144 96" aria-hidden="true" focusable="false"><use href="assets/supply-previews.svg#${item.id}"/></svg>`;
  }
  return `
    <button type="button" data-supply-preview="${item.id}" class="supply-preview ${item.id}" aria-haspopup="dialog" aria-controls="supply-detail">
      ${art}
      <strong>${item.name}</strong>
      ${item.tool ? `<small>${item.tool}</small>` : ''}
      <span>Coming soon</span>
    </button>`;
}

export function createSupplies({ openNeon }) {
  const host = document.getElementById('exchange-supplies');
  host.innerHTML = `
    <section aria-labelledby="supply-palette-heading">
      <h2 id="supply-palette-heading">Color palettes</h2>
      <p class="exchange-note">Tap a preview to take a closer look. Coming soon for coins.</p>
      <div class="supply-filters" role="group" aria-label="Filter color palettes">
        ${['New', 'Popular', 'All'].map(label => `
          <button type="button" data-shelf="${label}" aria-pressed="${label === 'All'}" aria-controls="supply-choices">
            <img src="assets/supply-${label.toLowerCase()}.svg" alt="${label}">
          </button>`).join('')}
      </div>
      <div id="supply-choices" class="supply-grid" aria-live="polite">
        ${palettes.map(previewCard).join('')}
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
      <div class="supply-grid">${brushes.map(previewCard).join('')}</div>
    </section>
    <section aria-labelledby="supply-paper-heading">
      <h2 id="supply-paper-heading" tabindex="-1">Medium packs</h2>
      <p class="exchange-note">Preview new papers, surfaces and the tools that go with them.</p>
      <div class="supply-grid">${upcomingSurfaces.map(previewCard).join('')}</div>
    </section>
    <dialog id="supply-detail" aria-labelledby="supply-title" aria-describedby="supply-description supply-availability">
      <div id="supply-art"></div>
      <h2 id="supply-title"></h2>
      <p id="supply-description"></p>
      <p id="supply-availability">Coming soon!<br><span>You’ll be able to unlock this with coins.</span></p>
      <form method="dialog"><button class="primary" autofocus>Back to Exchange</button></form>
    </dialog>`;

  const dialog = host.querySelector('#supply-detail');
  const filters = host.querySelectorAll('[data-shelf]');
  const choices = host.querySelectorAll('#supply-choices [data-supply-preview]');
  const previews = new Map([...palettes, ...brushes, ...upcomingSurfaces].map(item => [item.id, item]));
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      const shelf = filter.dataset.shelf;
      for (const other of filters) other.setAttribute('aria-pressed', String(other === filter));
      for (const choice of choices) {
        const palette = previews.get(choice.dataset.supplyPreview);
        choice.hidden = shelf === 'New' ? !palette.isNew : shelf === 'Popular' && !palette.popular;
      }
      host.querySelector('#supply-empty').hidden = [...choices].some(choice => !choice.hidden);
    });
  }
  for (const choice of host.querySelectorAll('[data-supply-preview]')) {
    choice.addEventListener('click', () => {
      const item = previews.get(choice.dataset.supplyPreview);
      dialog.className = item.id;
      dialog.querySelector('#supply-art').replaceChildren(choice.querySelector('img, svg, .foil-samples').cloneNode(true));
      dialog.querySelector('h2').textContent = item.name + (palettes.includes(item) ? ' palette' : '');
      dialog.querySelector('#supply-description').textContent = item.description;
      dialog.querySelector('#supply-availability span').hidden = Boolean(item.comingSoonOnly);
      dialog.showModal();
    });
  }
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
