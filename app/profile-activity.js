import { emotions } from './feed-actions.js';

const reactionIcons = new Map(emotions.map(([id, emoji]) => [id, emoji]));
const pageSize = 20;
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const get = id => document.getElementById(id);

function button(label, action) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'secondary';
  node.textContent = label;
  node.addEventListener('click', action);
  return node;
}

export function createProfileActivity({ cloud, getOwner, openPost, onDeleted }) {
  const dialog = get('artist-activity');
  const list = get('activity-list');
  const status = get('activity-status');
  const more = get('activity-more');
  let mode, cursor, session = 0;

  function addRow(row, account, isCurrent) {
    const isPost = mode === 'posts';
    const title = (isPost ? row.caption : row.post_title) || 'Untitled artwork';
    const card = document.createElement('article');
    const details = document.createElement('div');
    const heading = document.createElement('h3');
    heading.dir = 'auto';
    heading.textContent = title;
    const info = document.createElement('p');
    details.append(heading, info);
    if (isPost) {
      const image = document.createElement('img');
      image.loading = 'lazy';
      image.alt = '';
      image.src = row.thumbnail;
      card.append(image);
      const count = Number(row.like_count);
      info.textContent = count + (count === 1 ? ' like' : ' likes');
    } else {
      info.textContent = (reactionIcons.get(row.emotion) || '') + ' Reaction · ' + date.format(new Date(row.created_at));
    }
    const actions = document.createElement('div');
    actions.className = 'activity-actions';
    const view = button('View post', async () => {
      if (view.disabled || !isCurrent()) return;
      view.disabled = true;
      status.textContent = '';
      try { await openPost(account, isPost ? row.id : row.post_id, isCurrent); }
      catch { if (isCurrent()) status.textContent = 'This post couldn’t open. It may have been removed.'; }
      finally { view.disabled = false; }
    });
    actions.append(view);
    if (isPost) {
      const remove = button('Delete post', () => {
        const question = document.createElement('p');
        question.textContent = 'Remove this post from Home? Your drawing stays in Gallery.';
        const cancel = button('Keep post', () => {
          actions.replaceChildren(view, remove);
          remove.focus();
        });
        const confirm = button('Delete post', async () => {
          if (!isCurrent() || confirm.disabled) return;
          confirm.disabled = cancel.disabled = true;
          try {
            await cloud.managePost(account, row.id, row.revision, { remove: true });
            if (!isCurrent()) return;
            card.remove();
            status.textContent = 'Post removed. Your drawing is in Gallery.';
            (list.querySelector('button') || get('activity-close')).focus();
            void onDeleted();
          } catch (error) {
            if (!isCurrent()) return;
            if (error.code === '40001' || error.code === 'P0002') {
              void load(false);
              return;
            }
            status.textContent = 'Couldn’t remove this post. Try again.';
            confirm.disabled = cancel.disabled = false;
          }
        });
        confirm.classList.add('activity-delete');
        actions.replaceChildren(question, cancel, confirm);
        cancel.focus();
      });
      remove.classList.add('activity-delete');
      actions.append(remove);
    }
    details.append(actions);
    card.append(details);
    list.append(card);
  }

  async function load(append) {
    const account = getOwner();
    const active = session;
    const isCurrent = () => active === session && dialog.open && getOwner() === account;
    if (!account || !isCurrent()) return;
    if (!append) {
      list.replaceChildren();
      cursor = null;
    }
    const isPosts = mode === 'posts';
    more.disabled = true;
    status.textContent = 'Loading…';
    try {
      const rows = isPosts ? await cloud.listMyPosts(account, cursor, pageSize + 1)
        : await cloud.listNotifications(account, cursor, pageSize + 1);
      if (!isCurrent()) return;
      const page = rows.slice(0, pageSize);
      for (const row of page) addRow(row, account, isCurrent);
      cursor = page.at(-1);
      more.hidden = rows.length <= pageSize;
      more.textContent = 'Show more';
      status.textContent = list.childElementCount ? '' : isPosts ? 'Your published posts will appear here.' : 'No reactions to your posts yet.';
      if (!isPosts && page.some(row => !row.read_at)) {
        void cloud.readNotifications(account, page[0].id).catch(() => {});
      }
    } catch {
      if (!isCurrent()) return;
      status.textContent = 'Couldn’t load ' + (isPosts ? 'your posts.' : 'your notifications.');
      more.hidden = false;
      more.textContent = 'Try again';
    } finally { if (isCurrent()) more.disabled = false; }
  }
  function show(next) {
    if (!getOwner()) return;
    session++;
    mode = next;
    get('activity-heading').textContent = mode === 'posts' ? 'Posts' : 'Notifications';
    more.hidden = true;
    dialog.showModal();
    void load(false);
  }
  function reset() {
    session++;
    if (dialog.open) dialog.close();
    list.replaceChildren();
    cursor = mode = null;
    status.textContent = '';
  }
  get('my-posts-open').addEventListener('click', () => show('posts'));
  get('notifications-open').addEventListener('click', () => show('notifications'));
  get('activity-close').addEventListener('click', reset);
  dialog.addEventListener('close', () => { if (!dialog.open) reset(); });
  more.addEventListener('click', () => void load(Boolean(cursor)));
  return { reset };
}
