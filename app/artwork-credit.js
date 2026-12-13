import { applyUsernameColor } from './username-color.js';

export function artistCredit(name, owner, color, authorUrl, subscriber = false) {
  const linkable = owner && authorUrl;
  const artist = document.createElement(linkable ? 'a' : 'span');
  artist.className = linkable ? 'username artist-link' : 'username';
  artist.classList.toggle('subscriber-name', subscriber === true);
  artist.dir = 'auto';
  artist.textContent = name;
  if (linkable) artist.href = authorUrl(owner);
  applyUsernameColor(artist, color);
  return artist;
}

// The original title and creator come from the saved upload. Only the version
// title and the second byline belong to the artist who published a remix.
export function artworkCredit(item, authorUrl) {
  const group = document.createElement('span');
  group.className = 'original-credit';
  const source = document.createElement('span');
  const title = document.createElement('strong');
  title.dir = 'auto';
  title.textContent = item.originalTitle;
  source.append(title);
  const name = item.originalAuthorName || (!item.isRemix && item.authorName);
  if (name) source.append(' by ', artistCredit(name, item.originalOwner, item.originalAuthorColor, authorUrl, item.originalAuthorSubscriber));
  group.append(source);
  if (item.isRemix && item.authorName) {
    const remix = document.createElement('span');
    remix.append('Remixed by ', artistCredit(item.authorName, item.owner, item.authorColor, authorUrl, item.authorSubscriber));
    group.append(remix);
  }
  return group;
}
