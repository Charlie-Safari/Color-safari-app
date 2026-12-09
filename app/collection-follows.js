import { collections } from './coloring-pages.js';

// Release notices stay inside the app. A catalog entry opts in with its
// collectionId when the first public page in that collection is available.
export function createCollectionFollows({ cloud, onOpen }) {
  const button = document.getElementById('collection-follow');
  const status = document.getElementById('collection-follow-status');
  const releases = document.getElementById('collection-releases');
  const trails = document.querySelectorAll('[data-collection]');
  let owner;
  let selected;
  let following;
  let pending = false;
  let revision = 0;

  function render(message) {
    const active = following?.has(selected);
    button.hidden = !owner;
    button.disabled = pending;
    button.textContent = pending ? 'One moment…' : !following ? 'Try again'
      : active ? 'Stop following' : 'Notify me in Color Safari';
    status.textContent = message || (!owner ? 'Sign in to follow this collection.'
      : pending ? '' : !following ? 'Couldn’t load your followed collections.'
      : active ? 'Following. Look for the first release on Home.' : 'See the first release on Home.');
    for (const trail of trails) {
      trail.classList.toggle('following', Boolean(following?.has(trail.dataset.collection)));
    }
  }

  function showReleases() {
    releases.replaceChildren();
    const remaining = new Set(following);
    for (const [bookId, book] of Object.entries(collections)) {
      if (!remaining.has(book.collectionId)) continue;
      const index = book.pages.findIndex(page => page.freeSlug);
      if (index < 0) continue;
      remaining.delete(book.collectionId);
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'secondary';
      open.textContent = 'Now available · ' + book.title;
      open.addEventListener('click', () => onOpen({ bookId, index }, open));
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.className = 'guest-explore';
      dismiss.textContent = 'Dismiss and stop following';
      dismiss.addEventListener('click', () => update(book.collectionId, false));
      releases.append(open, dismiss);
    }
    releases.hidden = !releases.childElementCount;
  }

  async function update(id, follow) {
    if (!owner || pending) return;
    const request = ++revision;
    pending = true;
    render();
    try {
      if (id) {
        await cloud.followCollection(owner, id, follow);
        if (request !== revision) return;
        if (follow) following.add(id);
        else following.delete(id);
      } else {
        const saved = await cloud.followedCollections(owner);
        if (request !== revision) return;
        following = saved;
      }
      pending = false;
      render();
      showReleases();
    } catch {
      if (request !== revision) return;
      pending = false;
      render(id ? 'Couldn’t save this choice. Try again.' : '');
      if (!releases.hidden && !document.getElementById('collection-detail').open) {
        const error = document.createElement('p');
        error.setAttribute('role', 'status');
        error.textContent = 'Couldn’t dismiss this notice. Please try again.';
        releases.querySelector('[role=status]')?.remove();
        releases.append(error);
      }
    }
  }

  button.addEventListener('click', () => {
    if (!following) void update();
    else void update(selected, !following.has(selected));
  });
  return {
    setOwner(account) {
      revision++;
      owner = account;
      selected = following = undefined;
      pending = false;
      render();
      showReleases();
      if (owner) void update();
    },
    show(id) {
      selected = id;
      render();
    },
  };
}
