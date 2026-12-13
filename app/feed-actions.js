import { shareArtwork } from './artwork-export.js';

export const emotions = [
  ['hundred', '💯', 'One hundred'], ['heart', '💓', 'Like'], ['check', '✅', 'Yes'],
  ['angel', '👼', 'Angel'], ['sparkle', '✨', 'Sparkles'], ['rainbow', '🌈', 'Rainbow'],
  ['down', '👎', 'Thumbs down'], ['devil', '😈', 'Mischievous'], ['star', '⭐', 'Star'],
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
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22) rotate(-6deg)' },
          { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
      }
      status.textContent = '';
      if (selected === id) return;
      busy = true;
      try {
        await cloud.react(viewer, item, id);
        if (!current()) return;
        item.myReaction = selected = id;
        void refresh();
      } catch {
        if (current()) status.textContent = 'Couldn’t save your reaction. Try again.';
      } finally {
        busy = false;
      }
    });
  }
  const share = document.createElement('button');
  share.type = 'button';
  share.className = 'feed-share secondary';
  share.textContent = '↗';
  share.setAttribute('aria-label', 'Share');
  share.title = 'Share';
  const drawer = document.createElement('details');
  drawer.className = 'feed-drawer';
  const toggle = document.createElement('summary');
  toggle.setAttribute('aria-label', 'Post actions');
  const arrow = document.createElement('span');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = 'V';
  toggle.append(arrow);
  const icons = document.createElement('div');
  icons.className = 'feed-icon-row';
  icons.append(share);
  drawer.append(toggle, icons);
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
        share.setAttribute('aria-label', 'Share now');
        share.title = 'Share now';
      } else {
        prepared = undefined;
        share.setAttribute('aria-label', 'Share');
        share.title = 'Share';
      }
    } catch {
      status.textContent = 'Couldn’t open sharing. Try View artwork to download a copy.';
    } finally {
      share.disabled = false;
    }
  });
  group.append(strip, drawer, status);
  return group;
}
