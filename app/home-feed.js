import { artworkLabel, officialOfferPage, officialPageSource } from './coloring-pages.js';
import { artistCredit, artworkCredit } from './artwork-credit.js';
import { createPostMenu } from './post-menu.js';
import { feedActions } from './feed-actions.js';

export function createHomeFeed({ cloud, getOwner, openArtwork, authorUrl, refreshProgress, goHome, colorTemplate, openSafariPage, blackLight }) {
  const get = id => document.getElementById(id);
  const feed = get('home-artwork');
  const heading = get('home-heading');
  const homeTitle = heading.textContent;
  const empty = get('home-empty-feed');
  const status = get('home-feed-status');
  const more = get('home-more');
  const back = get('home-back');
  back.addEventListener('click', goHome);
  let generation = 0, previewRequest = 0, author = null, cursor = null;

  const menu = createPostMenu({
    feed, getOwner, cloud,
    onSaved(item, patch) {
      // Another read may fail after the server has already confirmed the edit.
      generation++;
      more.disabled = false;
      const card = [...feed.children].find(node => node.dataset.postId === item.id && node.dataset.owner === item.owner);
      if (!card) return void load();
      const updated = cardFor({ ...item, revision: item.revision + 1, allowTemplate: patch.allowTemplate });
      card.replaceWith(updated);
      updated.querySelector('.feed-sharing')?.focus({ preventScroll: true });
      status.textContent = 'Sharing preference updated.';
    },
    onConflict() { void load(false, 'This post changed on another device.'); },
  });

  function cardFor(item) {
    const viewer = getOwner();
    const card = document.createElement('article');
    card.className = 'artwork-card';
    card.dataset.postId = item.id;
    card.dataset.owner = item.owner;
    const header = document.createElement('header');
    header.className = 'feed-byline';
    header.append(item.originalTitle ? artworkCredit(item, authorUrl)
      : artistCredit(item.authorName, item.owner, item.authorColor, authorUrl, item.authorSubscriber));
    if (item.authorPlus) {
      const star = document.createElement('span');
      star.setAttribute('role', 'img');
      star.setAttribute('aria-label', 'CS+ member');
      star.textContent = '⭐';
      header.append(star);
    }
    menu.attach(header, item);
    const image = document.createElement('img');
    image.src = item.art;
    image.alt = item.postCaption || artworkLabel(item);
    image.loading = 'lazy';
    card.append(header, image);
    if (item.postCaption) {
      const caption = document.createElement('p');
      caption.className = 'feed-caption';
      caption.dir = 'auto';
      caption.textContent = item.postCaption;
      card.append(caption);
    }
    if (!item.originalTitle) {
      const page = document.createElement('p');
      page.textContent = artworkLabel(item);
      card.append(page);
    }
    if (item.postTags.length) {
      const tags = document.createElement('p');
      tags.className = 'feed-tags';
      tags.textContent = item.postTags.map(tag => '#' + tag).join('  ');
      card.append(tags);
    }
    let color;
    const currentCard = () => getOwner() === viewer && card.isConnected && !get('home-panel').hidden;
    const communitySource = item.bookId?.startsWith('uploaded-');
    const actions = feedActions({
      item, cloud, getOwner, selected: item.myReaction, refresh: refreshProgress,
      async onReaction() {
        if (!communitySource || !item.allowTemplate || color) return;
        try {
          const fresh = await cloud.getFeedPost(viewer, item);
          if (currentCard() && fresh.allowTemplate && fresh.colorThisReady && !color) addCommunityActions();
        } catch { /* Home will refresh this action on the next visit. */ }
      },
    });

    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'secondary';
    preview.textContent = '⛶';
    preview.setAttribute('aria-label', 'View artwork');
    preview.title = 'View artwork';
    preview.addEventListener('click', async () => {
      const request = ++previewRequest;
      preview.disabled = true;
      status.textContent = 'Opening artwork…';
      try {
        const full = await cloud.getFeedPost(viewer, item);
        if (request !== previewRequest || getOwner() !== viewer || !card.isConnected || get('home-panel').hidden) return;
        status.textContent = '';
        const recolor = full.allowTemplate && full.colorThisReady !== false && communitySource
          ? isCurrent => colorTemplate(full, preview, () => getOwner() === viewer && isCurrent())
          : undefined;
        openArtwork(full, recolor);
      } catch {
        if (request === previewRequest && getOwner() === viewer && card.isConnected) status.textContent = 'This post couldn’t open. Refresh Home to try again.';
      } finally { preview.disabled = false; }
    });
    function addCommunityActions() {
      color = document.createElement('button');
      color.type = 'button';
      color.className = 'primary';
      color.textContent = '🎨 Color this';
      color.addEventListener('click', async () => {
        color.disabled = true;
        status.textContent = '';
        try { await colorTemplate(item, color, currentCard); }
        catch {
          if (currentCard()) status.textContent = 'This coloring page couldn’t open. Refresh Home and try again.';
        }
        finally { color.disabled = false; }
      });
      const download = document.createElement('button');
      download.type = 'button';
      download.className = 'secondary';
      download.textContent = '⤓';
      download.setAttribute('aria-label', 'Download page');
      download.title = 'Download page';
      download.addEventListener('click', async () => {
        download.disabled = true;
        try {
          const account = getOwner();
          const template = await cloud.sharedTemplate(account, item);
          if (getOwner() !== account || !card.isConnected) return;
          const link = document.createElement('a');
          link.href = template.image;
          link.download = 'coloring-page.png';
          link.click();
        } catch (error) {
          status.textContent = error.message || 'This page couldn’t download.';
        } finally { download.disabled = false; }
      });
      actions.querySelector('.feed-icon-row').before(color);
      actions.querySelector('.feed-share').before(download);
    }
    const official = officialPageSource(item.bookId, item.page);
    const source = official?.page.blackLight && blackLight?.eligible ? official : officialOfferPage(item.bookId, item.page);
    if (source) {
      const seal = document.createElement('span');
      seal.className = 'official-safari-seal';
      seal.textContent = 'Official Color Safari';
      card.insertBefore(seal, image);
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'primary';
      open.textContent = '+ Add Safari Page';
      open.addEventListener('click', () => {
        if (source.page.blackLight) void blackLight.open(source.page.id, open);
        else openSafariPage(source.bookId, source.index, open, currentCard);
      });
      actions.prepend(open);
    } else if (item.allowTemplate === true && item.colorThisReady !== false && communitySource) addCommunityActions();
    actions.querySelector('.feed-share').before(preview);
    card.append(actions);
    return card;
  }

  async function load(append = false, notice = '') {
    const viewer = getOwner();
    if (!viewer) return;
    const request = ++generation;
    more.disabled = true;
    status.textContent = 'Loading posts…';
    try {
      const { items, next } = await cloud.listFeed(viewer, author, append ? cursor : null);
      if (request !== generation || viewer !== getOwner()) return;
      if (!append) {
        feed.replaceChildren();
      }
      feed.append(...items.map(cardFor));
      feed.hidden = !feed.childElementCount;
      empty.hidden = !feed.hidden;
      if (author && items.length) {
        const first = items[0];
        heading.replaceChildren('Posts by ', artistCredit(first.authorName, first.owner, first.authorColor, null, first.authorSubscriber));
      }
      cursor = next;
      more.hidden = !cursor;
      status.textContent = notice;
    } catch {
      if (request === generation) status.textContent = 'The feed couldn’t load. Reopen Home to try again.';
    } finally {
      if (request === generation) more.disabled = false;
    }
  }
  more.addEventListener('click', () => { if (cursor) void load(true); });

  function clear() {
    generation++;
    previewRequest++;
    author = cursor = null;
    menu.reset();
    feed.replaceChildren();
    feed.hidden = more.hidden = back.hidden = empty.hidden = true;
    heading.textContent = homeTitle;
    status.textContent = '';
  }
  function open(filter, notice = '') {
    clear();
    author = filter;
    back.hidden = !author;
    if (author) heading.textContent = 'Shared artwork';
    if (getOwner()) void load(false, notice);
    else status.textContent = 'Log in to see artwork shared by Color Safari artists.';
  }
  return { open, clear };
}
