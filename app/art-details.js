import { collections } from './coloring-pages.js';

export function normalizeTag(raw) {
  return raw.trim().replace(/^#+/, '').trim().replace(/\s+/gu, ' ');
}

export function createArtDetails(get, onChange) {
  const title = get('art-title-input');
  const selected = get('art-tags');
  const open = get('art-tags-open');
  const dialog = get('art-tag-dialog');
  const input = get('art-tag-input');
  const suggestions = get('art-tag-suggestions');
  const status = get('art-tag-status');
  let tags = [];
  let suggested = [];
  let editable = false;

  function value() {
    return { title: title.value.trim(), tags: [...tags] };
  }

  function tagButton(label, action) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = label;
    chip.addEventListener('click', action);
    return chip;
  }

  function render() {
    selected.replaceChildren(...tags.map(tag => {
      if (!editable) {
        const text = document.createElement('span');
        text.textContent = tag;
        return text;
      }
      const chip = tagButton(tag + ' ×', () => {
        tags = tags.filter(item => item !== tag);
        render();
        onChange(value());
        open.focus();
      });
      chip.setAttribute('aria-label', 'Remove tag ' + tag);
      return chip;
    }));
    const keys = new Set(tags.map(tag => tag.toLowerCase()));
    suggestions.replaceChildren(...suggested.map(tag => {
      const button = tagButton(tag, () => add(tag));
      button.disabled = keys.has(tag.toLowerCase()) || tags.length >= 8;
      return button;
    }));
  }

  function add(raw) {
    const tag = normalizeTag(raw);
    if (!tag || tag.length > 30) {
      status.textContent = 'Enter a tag between 1 and 30 characters.';
      return;
    }
    if (tags.some(item => item.toLowerCase() === tag.toLowerCase())) {
      status.textContent = 'That tag is already on your artwork.';
      return;
    }
    if (tags.length >= 8) {
      status.textContent = 'You can add up to eight tags.';
      return;
    }
    tags.push(tag);
    input.value = '';
    render();
    status.textContent = 'Added ' + tag + '.';
    onChange(value());
    input.focus();
  }

  title.addEventListener('input', () => onChange(value()));
  open.addEventListener('click', () => {
    input.value = status.textContent = '';
    dialog.showModal();
    input.focus();
  });
  get('art-tag-add').addEventListener('click', () => add(input.value));
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      add(input.value);
    }
  });
  get('art-tag-done').addEventListener('click', () => dialog.close());

  function load(item, allowEditing) {
    if (dialog.open) dialog.close();
    title.value = item.title || '';
    title.readOnly = !allowEditing;
    tags = [...(item.tags ?? [])];
    suggested = collections[item.bookId]?.pages[item.page]?.tags ?? ['Coloring', 'Original artwork'];
    editable = allowEditing;
    open.hidden = !editable;
    render();
  }

  return { load, value, close() { if (dialog.open) dialog.close(); } };
}
