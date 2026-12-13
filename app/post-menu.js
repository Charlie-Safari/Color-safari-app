import { artworkLabel, collections } from './coloring-pages.js';
import { normalizeTag } from './art-details.js';

const sharingAction = ['sharing', 'Color this settings', 'M4 12q8-12 16 0-8 12-16 0zM12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4'];
const actions = [
  ['remove', 'Delete post', 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'],
  ['caption', 'Edit caption', 'M14 5l5 5M4 20l5-1L21 7l-5-5L4 14z'],
  ['tags', 'Edit tags', 'M3 3h9l9 9-9 9-9-9zM8 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2'],
];

export function createPostMenu({ feed, getOwner, cloud, onSaved, onConflict }) {
  // A single editor serves every card. The card and gallery stay unchanged
  // until the server accepts the exact revision that was opened.
  const dialog = document.createElement('dialog');
  dialog.id = 'post-editor';
  dialog.setAttribute('aria-labelledby', 'post-editor-heading');
  dialog.innerHTML = `
    <header>
      <img alt="" width="68" height="54">
      <div><h2 id="post-editor-heading"></h2><small id="post-page"></small></div>
    </header>
    <p id="post-remove-note">This post, its caption and tags will disappear from Home. Your picture will stay in Profile → My artwork.</p>
    <label id="post-sharing-field" class="post-template-option" hidden>
      <span>Allow others to download and color the original page</span>
      <input type="checkbox" role="switch" id="post-sharing-input">
    </label>
    <div id="post-caption-fields">
      <textarea id="post-caption-input" aria-label="Caption" maxlength="280" rows="4" dir="auto" placeholder="Write a caption…"></textarea>
      <small id="post-counter"></small>
    </div>
    <div id="post-tag-fields">
      <div class="post-tag-row">
        <input id="post-tag-input" aria-label="New tag" placeholder="Add a tag" maxlength="31" autocomplete="off">
        <button type="button" id="post-tag-add" class="secondary">Add</button>
      </div>
      <div id="post-tags" class="post-chips"></div>
      <small id="post-tag-count"></small>
      <div id="post-suggestions" class="post-chips" role="group" aria-label="Suggested tags"></div>
    </div>
    <p id="post-editor-status" role="status"></p>
    <div class="post-editor-actions">
      <button type="button" class="secondary" id="post-cancel">Cancel</button>
      <button type="button" class="primary" id="post-save"></button>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const caption = find('textarea');
  const sharing = find('#post-sharing-input');
  const input = find('#post-tag-input');
  const save = find('#post-save');
  const cancel = find('#post-cancel');
  const status = find('#post-editor-status');
  let current, expanded;

  function collapse(focus = false) {
    if (!expanded) return;
    const { toggle, list } = expanded;
    expanded = undefined;
    toggle.setAttribute('aria-expanded', 'false');
    list.hidden = true;
    if (focus) toggle.focus({ preventScroll: true });
  }

  function outside(event) {
    if (expanded && !expanded.root.contains(event.target)) collapse();
  }
  document.addEventListener('click', outside);
  document.addEventListener('focusin', outside);
  document.addEventListener('keydown', event => {
    if (expanded && event.key === 'Escape') {
      event.preventDefault();
      collapse(true);
    }
  });

  function attach(header, item) {
    if (item.owner !== getOwner() || !item.owner) return;
    const root = document.createElement('div');
    root.className = 'feed-menu';
    const choices = item.templateEligible ? [...actions, sharingAction] : actions;
    root.innerHTML = `
      <button type="button" class="feed-menu-toggle" aria-expanded="false" aria-label="Post options">
        <svg viewBox="0 0 26 8" aria-hidden="true" width="24" height="8">
          <circle cx="4" cy="4" r="2.6"/><circle cx="13" cy="4" r="2.6"/><circle cx="22" cy="4" r="2.6"/>
        </svg>
      </button>
      <div class="feed-menu-options" hidden>
        ${choices.map(([key, label, path]) => `<button type="button" data-post-action="${key}">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24"><path d="${path}"/></svg>${label}
        </button>`).join('')}
      </div>`;
    const toggle = root.firstElementChild;
    const list = root.lastElementChild;
    list.id = 'post-options-' + item.id;
    toggle.setAttribute('aria-controls', list.id);
    toggle.addEventListener('click', () => {
      if (!list.hidden) return collapse();
      collapse();
      expanded = { root, toggle, list };
      list.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
    });
    root.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      if (list.hidden) toggle.click();
      const buttons = [...list.children];
      const i = buttons.indexOf(event.target);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      buttons[i === -1 ? (step > 0 ? 0 : buttons.length - 1) : (i + step + buttons.length) % buttons.length].focus();
    });
    for (const button of list.children) button.addEventListener('click', () => {
      collapse(true);
      if (getOwner() !== item.owner || !feed.contains(root)) return;
      open(item, button.dataset.postAction);
    });
    header.append(root);
  }

  function chip(text, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', onClick);
    return button;
  }

  function renderTags() {
    const { tags, item } = current;
    find('#post-tags').replaceChildren(...tags.map((tag, i) => chip('#' + tag + ' ×', 'Remove ' + tag, () => {
      tags.splice(i, 1);
      renderTags();
      input.focus();
    })));
    status.textContent = '';
    find('#post-tag-count').textContent = tags.length + ' of 8 tags';
    const suggestions = collections[item.bookId]?.pages[item.page]?.tags ?? [];
    const choices = tags.length === 8 ? [] : suggestions.filter(tag => !tags.some(t => t.toLowerCase() === tag.toLowerCase()));
    find('#post-suggestions').replaceChildren(...choices.map(tag => chip('+ ' + tag, 'Add ' + tag, () => addTag(tag))));
  }

  function addTag(raw) {
    const tag = normalizeTag(raw);
    const { tags } = current;
    if (!tag || tag.length > 30) status.textContent = 'Enter a tag between 1 and 30 characters.';
    else if (tags.length >= 8) status.textContent = 'Remove a tag before adding another.';
    else if (tags.some(t => t.toLowerCase() === tag.toLowerCase())) status.textContent = 'That tag is already on this post.';
    else {
      tags.push(tag);
      if (raw === input.value) input.value = '';
      renderTags();
      input.focus();
      return true;
    }
    input.focus();
    return false;
  }

  function count() { find('#post-counter').textContent = caption.value.length + ' / 280'; }
  caption.addEventListener('input', count);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      addTag(input.value);
    }
  });
  find('#post-tag-add').addEventListener('click', () => addTag(input.value));

  function open(item, action) {
    current = { item, action, tags: [...item.postTags] };
    dialog.dataset.action = action;
    find('img').src = item.art;
    find('#post-page').textContent = artworkLabel(item);
    find('h2').textContent = action === 'remove' ? 'Delete post?' : action === 'tags' ? 'Edit tags' : action === 'sharing' ? 'Color this settings' : 'Edit caption';
    find('#post-remove-note').hidden = action !== 'remove';
    find('#post-caption-fields').hidden = action !== 'caption';
    find('#post-tag-fields').hidden = action !== 'tags';
    find('#post-sharing-field').hidden = action !== 'sharing';
    sharing.checked = item.allowTemplate === true;
    caption.value = item.postCaption;
    count();
    input.value = status.textContent = '';
    if (action === 'tags') renderTags();
    save.textContent = action === 'remove' ? 'Delete post' : 'Save changes';
    busy(false);
    dialog.showModal();
    (action === 'remove' ? cancel : action === 'tags' ? input : action === 'sharing' ? sharing : caption).focus();
  }

  function busy(value) {
    save.disabled = cancel.disabled = caption.disabled = sharing.disabled = value;
    find('#post-tag-fields').inert = value;
  }

  function reset() {
    collapse();
    current = undefined;
    if (dialog.open) dialog.close();
    find('img').removeAttribute('src');
    caption.value = input.value = status.textContent = '';
    find('#post-tags').replaceChildren();
    find('#post-suggestions').replaceChildren();
  }
  cancel.addEventListener('click', reset);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!save.disabled) reset();
  });
  save.addEventListener('click', async () => {
    const editing = current;
    if (!editing || save.disabled || getOwner() !== editing.item.owner) return;
    const { item, action, tags } = editing;
    if (action === 'sharing' && sharing.checked === item.allowTemplate) {
      reset();
      return;
    }
    if (action === 'tags' && input.value.trim() && !addTag(input.value)) return;
    const patch = action === 'remove' ? { remove: true } : action === 'tags' ? { tags } :
      action === 'sharing' ? { allowTemplate: sharing.checked } : { caption: caption.value.trim() };
    busy(true);
    status.textContent = action === 'remove' ? 'Removing from Home…' : 'Saving…';
    try {
      await cloud.managePost(item.owner, item.id, item.revision, patch);
    } catch (error) {
      if (editing !== current) return;
      if (error.code === '40001' || error.code === 'P0002') {
        reset();
        onConflict();
        return;
      }
      busy(false);
      status.textContent = 'Couldn’t confirm your change. Check your connection and try again.';
      return;
    }
    if (editing !== current || getOwner() !== item.owner) return;
    reset();
    onSaved(item, patch);
  });

  return { attach, collapse, reset };
}
