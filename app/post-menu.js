// Published content is final. Owners can still withdraw permission to reuse their outline.
export function createPostMenu({ feed, getOwner, cloud, onSaved, onConflict }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'post-editor';
  dialog.setAttribute('aria-labelledby', 'post-editor-heading');
  dialog.innerHTML = `
    <h2 id="post-editor-heading">Color this settings</h2>
    <label class="post-template-option">
      <span>Allow others to download and color the original page</span>
      <input type="checkbox" role="switch" id="post-sharing-input">
    </label>
    <p id="post-editor-status" role="status"></p>
    <div class="post-editor-actions">
      <button type="button" class="secondary" id="post-cancel">Cancel</button>
      <button type="button" class="primary" id="post-save">Save changes</button>
    </div>`;
  document.body.append(dialog);
  const sharing = dialog.querySelector('input');
  const [cancel, save] = dialog.querySelectorAll('button');
  const status = dialog.querySelector('[role=status]');
  let current;

  function reset() {
    current = undefined;
    if (dialog.open) dialog.close();
    status.textContent = '';
  }
  function attach(header, item) {
    if (!item.templateEligible || item.owner !== getOwner()) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'feed-sharing secondary';
    button.textContent = 'Color this settings';
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => {
      if (getOwner() !== item.owner || !feed.contains(button)) return;
      current = item;
      sharing.checked = item.allowTemplate;
      sharing.disabled = save.disabled = false;
      status.textContent = '';
      dialog.showModal();
    });
    header.append(button);
  }
  cancel.addEventListener('click', reset);
  dialog.addEventListener('close', () => { if (!dialog.open) current = undefined; });
  save.addEventListener('click', async () => {
    const item = current;
    if (!item || save.disabled || getOwner() !== item.owner) return;
    const allowTemplate = sharing.checked;
    if (allowTemplate === item.allowTemplate) return reset();
    sharing.disabled = save.disabled = true;
    status.textContent = 'Saving…';
    try {
      await cloud.managePost(item.owner, item.id, item.revision, { allowTemplate });
      if (getOwner() !== item.owner) return;
      if (current === item) reset();
      onSaved(item, { allowTemplate });
    } catch (error) {
      if (current !== item) return;
      if (error.code === '40001' || error.code === 'P0002') {
        reset();
        onConflict();
      } else {
        sharing.disabled = save.disabled = false;
        status.textContent = 'Couldn’t save your sharing preference. Try again.';
      }
    }
  });
  return { attach, reset };
}
