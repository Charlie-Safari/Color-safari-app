const emptyMessage = 'Choose 🎨 Color this on a post to save the page here.';

export function createColorThisShelf({getOwner, listPages, removePage, openPage}) {
  const get = id => document.getElementById('color-this-' + id);
  const list = get('pages');
  const heading = get('heading');
  const status = get('status');
  const dialog = get('confirm');
  const feedback = get('remove-status');
  const yes = get('yes');
  const no = get('no');
  const toast = get('toast');
  const toastHome = toast.parentElement;
  let listRequest = 0;
  let target;
  let fadeTimer, clearTimer;

  function stopToast() {
    clearTimeout(fadeTimer);
    clearTimeout(clearTimer);
    toast.classList.remove('visible');
    toast.replaceChildren();
  }

  function added() {
    if (!getOwner()) return;
    clearTimeout(fadeTimer);
    clearTimeout(clearTimer);
    // The browser paints a modal above even fixed-position elements on the page.
    const preview = document.getElementById('studio-post-dialog');
    (preview.open ? preview : toastHome).append(toast);
    toast.replaceChildren('added to Draw Library!');
    toast.classList.add('visible');
    fadeTimer = setTimeout(() => {
      toast.classList.remove('visible');
      clearTimer = setTimeout(() => toast.replaceChildren(), 900);
    }, 2000);
    if (!document.getElementById('draw-panel').hidden) void visit();
  }

  function makeCard(page, owner) {
    const card = document.createElement('li');
    card.className = 'color-this-card';
    card.dataset.pageId = page.id;
    const title = page.title || 'Coloring page';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'project-tile';
    open.setAttribute('aria-label', 'Color ' + title);
    open.setAttribute('aria-haspopup', 'dialog');
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.src = page.image;
    const name = document.createElement('strong');
    name.dir = 'auto';
    name.textContent = title;
    open.append(img, name);
    open.addEventListener('click', async () => {
      if (getOwner() !== owner) return;
      open.disabled = true;
      try { await openPage(page.id, open); }
      catch {
        if (getOwner() === owner && card.isConnected) status.textContent = 'Couldn’t open this page. Try again.';
      } finally { open.disabled = false; }
    });

    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'color-this-minus';
    minus.textContent = '−';
    minus.setAttribute('aria-label', 'Remove ' + title);
    minus.setAttribute('aria-haspopup', 'dialog');
    minus.setAttribute('aria-controls', dialog.id);
    minus.addEventListener('click', () => {
      if (getOwner() !== owner || dialog.open) return;
      target = {id: page.id, owner};
      get('target').textContent = title;
      yes.disabled = no.disabled = false;
      feedback.textContent = '';
      dialog.showModal();
      no.focus();
    });
    card.append(open, minus);
    return card;
  }

  async function visit() {
    const owner = getOwner();
    const request = ++listRequest;
    if (!owner) {
      list.replaceChildren();
      status.textContent = 'Log in to save pages from the feed.';
      return;
    }
    status.textContent = list.childElementCount ? '' : 'Loading your pages…';
    try {
      const pages = await listPages(owner);
      if (request !== listRequest || getOwner() !== owner) return;
      list.replaceChildren(...pages.map(page => makeCard(page, owner)));
      status.textContent = pages.length ? '' : emptyMessage;
    } catch {
      if (request === listRequest && getOwner() === owner) status.textContent = 'Couldn’t load your pages. Reopen Draw to try again.';
    }
  }

  no.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (yes.disabled) event.preventDefault(); });
  dialog.addEventListener('close', () => { if (!dialog.open) target = undefined; });
  yes.addEventListener('click', async () => {
    const choice = target;
    if (!choice || choice.owner !== getOwner() || yes.disabled) return;
    yes.disabled = no.disabled = true;
    feedback.textContent = 'Removing…';
    try {
      await removePage(choice.owner, choice.id);
      if (choice !== target || choice.owner !== getOwner()) return;
      ++listRequest;
      const card = Array.from(list.children).find(node => node.dataset.pageId === choice.id);
      const next = card?.nextElementSibling || card?.previousElementSibling;
      dialog.close();
      card?.remove();
      status.textContent = list.childElementCount ? 'Page removed.' : 'Page removed. ' + emptyMessage;
      (next?.querySelector('button') || heading).focus();
    } catch {
      if (choice === target && choice.owner === getOwner()) {
        feedback.textContent = 'Couldn’t remove this page. Try again.';
        yes.disabled = no.disabled = false;
        no.focus();
      }
    }
  });

  function clear() {
    ++listRequest;
    target = undefined;
    if (dialog.open) dialog.close();
    get('target').textContent = '';
    feedback.textContent = '';
    list.replaceChildren();
    status.textContent = '';
    stopToast();
  }

  return {visit, clear, added};
}
