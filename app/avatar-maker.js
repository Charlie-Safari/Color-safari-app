// Personal portraits never replace the animal displayed on a public nameplate.
// The saved recipe contains only palette values and choices, never SVG or HTML.
const faces = { boy: '👦 Boy', girl: '👧 Girl', neutral: '🧑 Neutral' };
const haircuts = {
  business: 'Business', caesar: 'Caesar', surf: 'Surfer shag', long: 'Long & neat',
  afro: 'Short Afro', puff: 'Long Afro', curls: 'Jheri curls', fade: 'Artistic shave',
  swoop: 'Short swoop', emo: 'Long swoop', punk: 'Mohawk',
};
const glasses = { none: 'No glasses', sun: 'Sun shades', art: 'Art glasses', sport: 'Rainbow visor',
  wayfarer: 'Wayfarers', party: 'Festival' };
const stickers = { none: 'No sticker', star: 'Star charm', clover: 'Clover', rainbow: 'Rainbow', heart: 'Heart' };
const skin = ['#ffe6d1','#f9d4b5','#f4bf97','#e8a477','#d58f60','#bb754b','#a45c3c','#84452e','#603226','#42241f'];
const natural = ['#211e2a','#392426','#593029','#814233','#a86235','#be7845','#a37950','#cb9c5f','#ecbd66','#ffe4a3','#aea9b4','#fffaf1'];
const tints = {
  boy: ['#6864eb','#2286bc','#0f9878','#e95f44'],
  girl: ['#fa6f9b','#a95ad7','#e15253','#2eafbb'],
  neutral: ['#8051c4','#26a895','#fc7c40','#dc588f'],
};
const eyes = ['#382737','#663b20','#ae7032','#7e9343','#167a6d','#398cd6','#688597','#8f47ce','#e93a94','rainbow'];
const pastels = ['#ffc4ce','#ffceb0','#ffea93','#d1e792','#90e4bc','#96e0e6','#93ccf8','#bec7ff','#d1acf3','#f5b8e1','#ece2d5','#fffdf4'];
const extras = { freckles: 'Freckles', blush: 'Rose cheeks', liner: 'Eyeliner', lips: 'Pink lipstick' };
const sections = ['Face', 'Hair', 'Eyes', 'Extras', 'Shirt'];
const initial = { face: 'neutral', skin: skin[4], cut: 'surf', hair: natural[2], eyes: eyes[4],
  glasses: 'none', sticker: 'none', heart: '#ec4772', shirt: pastels[4] };
const isHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
function recipe(input) {
  const result = { ...initial };
  for (const [key, options] of Object.entries({ face: faces, cut: haircuts, glasses, sticker: stickers })) {
    const value = input?.[key];
    if (typeof value === 'string' && Object.hasOwn(options, value)) result[key] = value;
  }
  for (const key of ['eyes', 'hair', 'heart']) {
    if (isHex(input?.[key])) result[key] = input[key].toLowerCase();
  }
  if (input?.eyes === 'rainbow') result.eyes = 'rainbow';
  if (skin.includes(input?.skin)) result.skin = input.skin;
  if (pastels.includes(input?.shirt)) result.shirt = input.shirt;
  for (const key of Object.keys(extras)) result[key] = input?.[key] === true;
  return result;
}

const rainbow = ['#ff696f','#ffa63b','#ffe96c','#6de294','#4bbdf2','#a574ed'];
const path = (d, fill, attr = '') => '<path d="' + d + '" fill="' + fill + '" ' + attr + '/>';
const line = (d, color, width) => path(d, 'none', 'stroke="' + color + '" stroke-width="' + width + '"');
const oval = (x, y, rx, ry, fill) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"/>';
const pair = shape => shape + '<g transform="translate(240 0) scale(-1 1)">' + shape + '</g>';
const group = (transform, shape) => '<g transform="' + transform + '">' + shape + '</g>';
const shine = d => '<g opacity=".23">' + line(d, 'white', 4) + '</g>';
const ink = '#3b2530';
const outline = 'stroke="#362333" stroke-opacity=".58" stroke-width="2.5"';
const longBack = 'M53 213Q37 188 44 117Q42 31 120 31Q198 31 196 117Q203 188 187 213L156 221L118 206L77 220Z';
const crown = 'M53 137Q39 41 113 35Q195 31 187 137';
const fringe = 'Q171 127 170 92Q140 65 91 88Q72 92 68 121L56 136Z';

function hairstyle({ cut, face, hair }, paint) {
  let back = '', front = '', detail = '';
  const tuft = face === 'boy' ? -4 : face === 'girl' ? 5 : 0;
  const puff = (x, y, r) => oval(x, y, r, r, paint);
  switch (cut) {
    case 'business':
      front = 'M55 137Q41 77 68 64Q64 49 52 47Q76 29 102 35Q174 12 185 72Q196 95 184 138L174 132Q171 88 153 77Q106 101 77 82L67 128Z';
      detail = shine('M74 55Q107 69 142 43M91 74Q131 74 154 54M164 60Q180 71 179 104');
      break;
    case 'caesar':
      front = crown + 'L175 129L166 94L159 101L151 94L143 101L134 95L124 102L113 96L104 100L94 93L83 99L74 92L65 130Z';
      detail = shine('M82 68L78 78M97 59L94 73M113 54L111 70M130 53L131 71M147 59L151 76M162 68L166 79');
      break;
    case 'surf':
      back = path('M41 176Q50 161 45 141L27 147Q48 119 45 90Q43 45 107 40Q183 18 194 99Q196 126 211 139L193 137Q192 166 204 175Q181 171 171 161L173 181L145 171L82 176L66 164Q52 175 41 176Z', paint, outline);
      front = 'M52 128Q34 110 48 79L28 87Q48 52 77 51Q82 36 76 26L101 37Q141 11 171 44Q193 46 205 78L186 72Q202 104 189 132L175 121Q174 83 145 75Q126 98 95 102L104 86Q88 102 69 98L62 131Z';
      detail = shine('M51 74Q76 60 91 62M76 83Q103 79 116 54M112 67Q137 35 157 54M159 62Q180 72 183 97');
      break;
    case 'long':
      back = path(longBack, paint, outline) + pair(shine('M56 128Q50 178 61 199'));
      front = 'M48 150Q38 47 108 32L120 36Q193 21 193 153Q167 126 161 99Q129 94 120 66Q105 91 78 98Q69 132 48 150Z';
      detail = pair(shine('M103 49Q70 54 59 99M104 63Q93 78 81 81'));
      break;
    case 'afro':
    case 'puff': {
      const large = cut === 'puff';
      const r = large ? 25 : 19;
      const rx = large ? 77 : 60;
      const ry = large ? 80 : 57;
      // Lay the outer curls along an oval, with room for the forehead.
      const ring = (n, cx, cy, w, h, size) => Array.from({ length: n }, (_, i) => {
        const a = 2 * Math.PI * i / n;
        return puff(cx + w*Math.cos(a), cy + h*Math.sin(a), size + 2*Math.sin(i*4));
      }).join('');
      back = oval(120, 105, rx, ry, paint) + ring(23, 120, large ? 112 : 98, rx, ry, r);
      if (large) back += pair(puff(60,179,27) + puff(80,191,23));
      detail = oval(120, 67, 61, 27, paint) + pair(puff(61,99,19) + puff(73,83,17) + puff(95,79,18)) + puff(120,80,17);
      detail += shine('M66 63Q65 51 79 51M88 43Q95 34 104 42M119 34Q132 29 139 39M146 52Q158 44 165 57M83 76Q93 65 101 74');
      break;
    }
    case 'curls':
      back = path('M47 186Q21 120 42 82Q49 22 121 32Q195 27 200 92Q216 161 187 187L139 199H76Z', paint, outline);
      front = crown + fringe;
      detail = pair([0,1,2,3].map(i => group('translate(' + (i*8) + ' ' + (i%2*8) + ')',
        line('M43 92C18 104 66 120 42 139S62 167 41 183', hair, 11) +
        shine('M42 95Q36 101 43 106M41 143Q36 150 43 156'))).join(''));
      detail += [0,1,2,3,4,5].map(i => group('translate(' + i*16 + ' ' + (i%2*6) + ')',
        line('M81 57C60 62 100 80 78 92', hair, 15) + shine('M78 59Q75 61 80 69'))).join('');
      break;
    case 'fade':
      front = crown + 'L177 131L172 101Q155 85 155 67Q106 97 68 85L63 127Z';
      detail = path('M145 70Q166 86 174 128L184 135Q189 90 174 63Z', '#fff4d456') +
        line('M158 80L177 88L166 94L182 102M173 109L182 113', '#fff1cd', 3) +
        shine('M71 66Q99 73 122 53M92 52Q101 52 108 47');
      break;
    case 'swoop':
    case 'emo':
      if (cut === 'emo') back = path('M36 239Q41 189 38 108Q37 34 117 33Q203 24 198 118L208 237L177 221L156 235L137 201L82 219L65 209Z', paint, outline);
      front = 'M49 152Q28 101 46 67L34 71Q69 20 130 29Q195 22 191 121L178 132Q173 85 150 71Q132 126 78 146L93 126Q72 149 49 152Z';
      detail = shine('M65 96Q112 76 122 48M56 119Q113 95 136 58M158 46Q171 52 180 78');
      break;
    case 'punk':
      front = 'M55 133Q40 58 100 55L76 26L104 37L110 6L128 30L155 8L147 42L176 33L154 61Q195 73 185 133L173 127L161 81Q135 87 122 107Q104 84 76 85L65 128Z';
      detail = shine('M114 42L122 81M140 35L132 64M95 54L108 68') + pair(line('M61 99L71 94M60 109L68 105', '#fff1cd', 3));
      break;
  }
  // Vary the outline and fringe without coupling any texture to complexion.
  const crop = face === 'boy' ? 'translate(4 0) scale(.967 1)' :
    face === 'girl' ? 'translate(-4 0) scale(1.033 1)' : '';
  const bow = group('translate(172 63) rotate(23)',
    path('M0 0Q-30 -30 -23 8Q-23 22 0 5Q24 20 23 6Q30 -29 0 0Z','#ff70a7','stroke="#922e63" stroke-width="2"') +
    line('M-14 0L-6 3M14 1L6 4', '#ffb6da', 3) + oval(0,3,6,7,'#e3347d'));
  const wisps = face === 'girl' ? pair(path('M56 102Q74 113 62 151L56 166Q61 147 54 134Z', paint)) :
    face === 'boy' ? pair(path('M52 102L67 103L64 137L56 130Z', paint)) : '';
  return { back, front: group(crop, group('translate(0 ' + tuft + ')',
    (front ? path(front, paint, outline) : '') + wisps + detail)) + (face === 'girl' ? bow : '') };
}

function eyewear(style, spectrum) {
  if (style === 'none') return '';
  const bridge = line('M109 131Q120 125 131 131M54 124L68 127M186 124L172 127', ink, 5);
  const reflection = pair(shine('M77 138L89 124M86 141L99 125'));
  const lens = '#251e47e5';
  const rim = 'stroke="#2d253e" stroke-width="4.5"';
  switch (style) {
    case 'sun':
      return bridge + pair('<circle cx="88" cy="132" r="21" fill="' + lens + '" ' + rim + '/>') + reflection;
    case 'art':
      return bridge + path('M65 114H109L108 150H66Z', '#9141c097', 'stroke="#6836a4" stroke-width="5"') +
        path('M127 146L153 111L179 146Z', '#ffbf56a1', 'stroke="#ae4026" stroke-width="5"') + reflection;
    case 'sport':
      return path('M56 117Q119 110 184 117L177 147Q152 159 132 148L120 136L108 148Q84 159 63 147Z', spectrum, rim) +
        pair(shine('M73 138L90 119M82 142L103 119')) + line('M55 116Q120 110 185 116', '#fff7e6', 4);
    case 'wayfarer':
      return bridge + pair(path('M61 117Q85 113 111 119Q111 146 101 150Q75 156 68 145Z', lens, rim)) + reflection;
    case 'party':
      return bridge + pair(path('M89 105L99 120L117 122L104 136L106 155L89 147L71 155L74 136L61 122L80 120Z',
        '#ad2779cd', 'stroke="#ffcf54" stroke-width="4"')) + reflection;
  }
}
function charm({ sticker, heart }) {
  switch (sticker) {
    case 'star': return path('M0 -12L3 -4L12 -4L5 2L8 11L0 6L-8 11L-5 2L-12 -4L-3 -4Z', '#ffcc38');
    case 'clover': return line('M-1 0Q-1 9 6 11', '#28704a', 3) +
      [-5,5].map(x => oval(x, -5, 5.5, 5.5, '#40ad54') + oval(x, 5, 5.5, 5.5, '#40ad54')).join('');
    case 'rainbow': return rainbow.slice(0,5).map((color, i) => {
      const r = 12-i*2;
      return line('M-' + r + ' 5a' + r + ' ' + r + ' 0 0 1 ' + r*2 + ' 0', color, 2.5);
    }).join('');
    case 'heart': return path('M0 11C-26 -5 -8 -17 0 -7C8 -17 26 -5 0 11Z', heart);
    default: return '';
  }
}

let serial = 0;
function portrait(config, miniature = false) {
  // IDs must be unique across every style thumbnail and the larger preview.
  const id = 'cs-portrait-' + ++serial + '-';
  const ref = name => 'url(#' + id + name + ')';
  const hair = hairstyle(config, ref('hair'));
  const iris = config.eyes === 'rainbow' ? ref('spectrum') : config.eyes;
  const gradient = (name, colors, angle = 0) => '<linearGradient id="' + id + name + '" gradientTransform="rotate(' + angle + ' .5 .5)">' +
    colors.map((color,i) => '<stop offset="' + 100*i/(colors.length-1) + '%" stop-color="' + color + '"/>').join('') + '</linearGradient>';
  const defs = '<defs>' + gradient('sky',['#74cdfb','#c5f0ff','#fff9d9'],90) +
    gradient('hair',[config.hair,config.hair,'#211a33'],76) + gradient('spectrum', rainbow, 28) +
    gradient('shadow',['#fffce125','#ffefd700','#9b41251a','#6110363e'],68) + '</defs>';
  const cloud = path('M0 29Q-4 10 14 13Q22 -11 45 7Q58 5 63 19Q81 14 83 29Z', '#fffef8');
  const sky = '<rect width="240" height="240" fill="' + ref('sky') + '"/>' + group('translate(-14 36) scale(.85)',cloud) +
    group('translate(159 67)', cloud) + group('translate(-37 154) scale(1.4)', cloud) +
    group('translate(158 180) scale(1.35)', cloud);
  const shirt = path('M21 253Q25 218 68 215Q91 212 103 200H137Q148 212 174 215Q210 217 219 253Z', config.shirt, outline) +
    line('M75 215Q120 254 165 215', '#55416730', 5) + line('M78 212Q120 249 162 212', '#ffffff91', 3);
  const neck = path('M97 179H143L144 209Q121 231 96 209Z', config.skin, outline) +
    path('M99 190H141V208Q119 214 99 204Z','#7332214d');
  const ears = pair(oval(58,142,15,19,config.skin) + oval(57,143,8,10,'#a734373d'));
  const head = 'M57 115Q57 51 120 51Q183 51 183 115V145C183 182 151 206 120 206S57 182 57 145Z';
  const dark = skin.indexOf(config.skin) > 7;
  const eye = oval(92,135,17,19,'#fffcf8') + oval(94,135,12,15,iris) + oval(94,136,6.5,10,'#2a1f31') +
    oval(90,129,4.3,4.3,'#ffffff') + oval(98,140,1.8,1.8,'#ffffff') +
    line('M75 132Q78 113 94 116Q105 117 109 131',ink,config.liner ? 4.5 : 2.4) +
    (config.liner ? path('M72 129L65 116L82 122Z', ink) : '') +
    line('M77 109Q90 101 102 108',dark ? '#241925' : ink,4.8);
  const freckles = config.freckles ? pair([[70,157],[76,161],[82,156],[89,159],[96,155],[107,156]].map(([x,y]) =>
    oval(x,y,1.7,1.7,dark ? '#f2b188aa' : '#55271fe0')).join('')) : '';
  const grin = 'M96 170Q120 179 144 170Q138 191 120 192Q102 191 96 170Z';
  const smile = path(grin,'#6d2336', config.lips ? 'stroke="#ee4276" stroke-width="6"' : outline) +
    path('M99 173Q120 180 141 173L137 180Q120 185 103 180Z','#fff') + path('M108 187Q120 182 132 187Q120 195 108 187Z','#fb8492');
  const face = path(head,config.skin,outline) + path(head,ref('shadow')) +
    pair(oval(79,158,16,8, config.blush ? '#f74a69a6' : '#e0595b29')) + freckles +
    pair(eye) + line('M115 155Q120 159 125 155','#60272285',3.2) + smile + hair.front + eyewear(config.glasses, ref('spectrum')) +
    group('translate(161 162) rotate(10) scale(.82)', '<g stroke="white" stroke-width="3.3" paint-order="stroke">' + charm(config) + '</g>');
  return '<svg class="personal-avatar" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" stroke-linecap="round" stroke-linejoin="round" ' +
    (miniature ? 'aria-hidden="true"' : 'role="img" aria-label="Your private avatar"') + '>' + defs +
    (miniature ? '' : sky) + hair.back + shirt + neck + ears + face + '</svg>';
}

export function avatarPortrait(config) {
  const template = document.createElement('template');
  template.innerHTML = portrait(recipe(config));
  return template.content.firstElementChild;
}

export function createAvatarMaker({ getOwner, load, save, getLevel }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'avatar-maker';
  dialog.setAttribute('aria-labelledby', 'avatar-maker-title');
  dialog.innerHTML = `
    <header class="am-header">
      <h2 id="avatar-maker-title">My avatar</h2>
      <button id="avatar-store" type="button"><span aria-hidden="true">🛍️</span> Avatar shop</button>
      <button type="button" id="avatar-close" aria-label="Close avatar creator" autofocus>×</button>
    </header>
    <div class="am-main">
      <section class="am-preview" aria-label="Your portrait">
        <div class="am-print"></div>
        <div class="am-info">
          <strong id="avatar-level"></strong>
          <progress id="avatar-progress" aria-label="Progress to the next level"></progress>
          <small id="avatar-points"></small>
          <p>Private to you. Your animal stays on your profile.</p>
        </div>
      </section>
      <section class="am-edit" aria-label="Customize your avatar">
        <div class="am-parts" role="group" aria-label="Choose what to change"></div>
        <div class="am-choices" tabindex="0" aria-label="Avatar options"></div>
      </section>
    </div>
    <div class="am-bottom">
      <span id="avatar-status" role="status"></span>
      <button class="secondary" type="button" id="avatar-retry" hidden>Try again</button>
      <button class="primary" type="button" id="avatar-save" disabled>Save avatar</button>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const status = find('#avatar-status');
  const saveButton = find('#avatar-save');
  const retryButton = find('#avatar-retry');
  const parts = find('.am-parts');
  const choices = find('.am-choices');
  const preview = find('.am-print');
  const edit = find('.am-edit');
  let config, owner, generation = 0, saving = false;

  function setLevel() {
    const level = getLevel();
    const bar = find('#avatar-progress');
    const points = find('#avatar-points');
    find('#avatar-level').textContent = level ? (level.prestige ? '🏅 Prestige ' + level.prestige + ' · ' : '') + 'Level ' + level.level : 'Level unavailable';
    bar.hidden = points.hidden = !level;
    bar.max = level?.needed || 1;
    bar.value = level?.progress || 0;
    points.textContent = level ? level.progress + ' / ' + level.needed + ' points' : '';
  }
  function paint() {
    preview.replaceChildren(avatarPortrait(config));
    for (const button of choices.querySelectorAll('button')) {
      const { key, option } = button.dataset;
      button.setAttribute('aria-pressed', String(config[key]) === option ? 'true' : 'false');
    }
    for (const field of choices.querySelectorAll('input')) {
      if (isHex(config[field.name])) field.value = config[field.name];
    }
    for (const thumb of choices.querySelectorAll('[data-cut], [data-glasses]')) {
      thumb.innerHTML = portrait({ ...config, cut: thumb.dataset.cut || config.cut,
        glasses: thumb.dataset.glasses || 'none', sticker: 'none' }, true);
    }
  }
  function pick(key, value) {
    config[key] = value;
    status.textContent = '';
    if (key === 'sticker') find('.am-heart').hidden = value !== 'heart';
    paint();
  }
  function groupOf(title, type) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    const row = document.createElement('div');
    row.className = 'am-row am-' + type;
    fieldset.append(legend, row);
    choices.append(fieldset);
    return row;
  }
  function optionButton(row, key, value, name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = key;
    button.dataset.option = value;
    button.setAttribute('aria-label', name);
    button.title = name;
    button.addEventListener('click', () => pick(key, typeof value === 'boolean' ? !config[key] : value));
    row.append(button);
    return button;
  }
  function options(title, key, entries) {
    const row = groupOf(title, key);
    for (const [value, name] of Object.entries(entries)) {
      const button = optionButton(row, key, value, name);
      const icon = document.createElement('span');
      if (key === 'cut') icon.dataset.cut = value;
      else if (key === 'face') {
        icon.textContent = name.split(' ')[0];
        icon.setAttribute('aria-hidden', 'true');
      } else if (key === 'glasses') {
        icon.dataset.glasses = value;
      } else if (key === 'sticker') {
        icon.textContent = { none: '∅', star: '⭐', clover: '🍀', rainbow: '🌈', heart: '💗' }[value];
      }
      button.append(icon, key === 'face' ? name.split(' ')[1] : name);
    }
  }
  function swatches(title, key, palette, custom = false) {
    const row = groupOf(title, 'colors');
    for (const [i, color] of palette.entries()) {
      const label = color === 'rainbow' ? 'Rainbow eyes' : title + ' ' + (i + 1) + (key === 'skin' ? ' of ' + palette.length : ' ' + color);
      const button = optionButton(row, key, color, label);
      button.style.setProperty('--am-color', color === 'rainbow' ? 'conic-gradient(#ff6261,#ffdd66,#53dc96,#48b5ff,#9c68e6,#ff6261)' : color);
    }
    if (custom) {
      const label = document.createElement('label');
      label.className = 'am-custom';
      const input = document.createElement('input');
      input.name = key;
      input.type = 'color';
      input.value = isHex(config[key]) ? config[key] : '#8853d4';
      input.addEventListener('input', () => pick(key, input.value));
      label.append(input, 'Custom ' + title.toLowerCase());
      row.after(label);
    }
    return row.parentElement;
  }

  function select(part) {
    for (const button of parts.children) button.setAttribute('aria-pressed', String(button.textContent === part));
    choices.replaceChildren();
    if (part === 'Face') {
      options('Choose a look', 'face', faces);
      swatches('Skin tone', 'skin', skin);
      const row = groupOf('Finishing touches', 'extras');
      for (const [key, name] of Object.entries(extras)) optionButton(row, key, true, name).textContent = name;
    } else if (part === 'Hair') {
      swatches('Hair color', 'hair', [...natural, ...tints[config.face]], true);
      options('Hairstyle', 'cut', haircuts);
    } else if (part === 'Eyes') {
      swatches('Eye color', 'eyes', eyes, true);
      options('Glasses', 'glasses', glasses);
    } else if (part === 'Extras') {
      options('Cheek sticker', 'sticker', stickers);
      const tint = swatches('Heart color', 'heart', ['#ec4772', ...rainbow, '#fffefe','#43243b'], true);
      tint.classList.add('am-heart');
      tint.hidden = config.sticker !== 'heart';
    } else if (part === 'Shirt') {
      swatches('Shirt color', 'shirt', pastels);
    }
    choices.scrollTop = 0;
    paint();
  }
  for (const part of sections) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = part;
    button.addEventListener('click', () => select(part));
    parts.append(button);
  }

  function clear() {
    generation++;
    config = owner = undefined;
    saving = false;
    edit.inert = true;
    saveButton.disabled = true;
    saveButton.textContent = 'Save avatar';
    retryButton.hidden = true;
    status.textContent = '';
    choices.replaceChildren();
    preview.replaceChildren();
    for (const button of parts.children) button.removeAttribute('aria-pressed');
  }
  function reset() {
    clear();
    if (dialog.open) dialog.close();
  }
  async function open() {
    clear();
    owner = getOwner();
    if (!owner) return;
    if (!dialog.open) dialog.showModal();
    const request = generation;
    status.textContent = 'Opening your avatar…';
    setLevel();
    try {
      const saved = await load(owner);
      if (request !== generation || !dialog.open || owner !== getOwner()) return;
      config = recipe(saved);
      select('Face');
      setLevel();
      edit.inert = false;
      saveButton.disabled = false;
      status.textContent = '';
    } catch {
      if (request !== generation || owner !== getOwner()) return;
      status.textContent = 'Couldn’t load your avatar.';
      retryButton.hidden = false;
    }
  }
  saveButton.addEventListener('click', async () => {
    if (!config || saving || owner !== getOwner()) return;
    const request = generation;
    saving = edit.inert = saveButton.disabled = true;
    saveButton.textContent = 'Saving…';
    status.textContent = '';
    try {
      await save(owner, recipe(config));
      if (request === generation && owner === getOwner()) status.textContent = 'Avatar saved!';
    } catch {
      if (request === generation && owner === getOwner()) status.textContent = 'Couldn’t save. Please try again.';
    } finally {
      if (request === generation) {
        saving = edit.inert = saveButton.disabled = false;
        saveButton.textContent = 'Save avatar';
      }
    }
  });
  retryButton.addEventListener('click', open);
  find('#avatar-close').addEventListener('click', reset);
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  find('#avatar-store').addEventListener('click', () => { status.textContent = 'Avatar shop coming soon!'; });
  return { open, reset };
}
