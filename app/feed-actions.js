import { shareArtwork } from './artwork-export.js';

const emotions = [
  ['hundred', '💯', 'One hundred'], ['heart', '💓', 'Like'], ['check', '✅', 'Yes'],
  ['angel', '👼', 'Angel'], ['sparkle', '✨', 'Sparkles'], ['look', '🔍', 'Taking a closer look'],
  ['down', '👎', 'Thumbs down'], ['devil', '😈', 'Mischievous'],
];

export function feedActions({ item, cloud, getOwner, selected, refresh }) {
  const group = document.createElement('div');
  group.className = 'feed-actions';
  const strip = document.createElement('div');
  strip.className = 'feed-reactions';
  strip.role = 'group';
  strip.setAttribute('aria-label', 'React to this artwork');
  const status = document.createElement('small');
  status.role = 'status';
  const viewer = getOwner();
  const current = () => viewer === getOwner() && group.isConnected;
  let busy = false;
  function paint() {
    for (const button of strip.children) {
      button.setAttribute('aria-pressed', String(selected === button.dataset.reaction));
      button.setAttribute('aria-disabled', String(busy));
    }
  }
  for (const [id, emoji, label] of emotions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = emoji;
    button.dataset.reaction = id;
    button.setAttribute('aria-label', label);
    button.title = label;
    strip.append(button);
    button.addEventListener('click', async () => {
      if (busy || !current()) return;
      busy = true;
      const before = selected;
      selected = before === id ? null : id;
      status.textContent = '';
      paint();
      try {
        await cloud.react(viewer, item, selected);
        item.myReaction = selected;
        if (current()) void refresh();
      } catch {
        selected = before;
        status.textContent = 'Couldn’t save your reaction. Try again.';
      } finally {
        busy = false;
        paint();
      }
    });
  }
  paint();
  const share = document.createElement('button');
  share.type = 'button';
  share.className = 'feed-share secondary';
  share.textContent = 'Share';
  let prepared;
  share.addEventListener('click', async () => {
    if (!current() || share.disabled) return;
    share.disabled = true;
    status.textContent = 'Opening artwork…';
    try {
      const full = prepared || await cloud.getFeedPost(viewer, item);
      if (!current()) return;
      // Some mobile browsers require a fresh tap after a network request.
      if (await shareArtwork(full, status) === 'retry') {
        prepared = full;
        share.textContent = 'Share now';
      } else {
        prepared = undefined;
        share.textContent = 'Share';
      }
    } catch {
      status.textContent = 'Couldn’t open sharing. Try View artwork to download a copy.';
    } finally {
      share.disabled = false;
    }
  });
  group.append(strip, share, status);
  return group;
}
