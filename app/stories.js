// Episode metadata only. Access comes from the artist's owned IDs, never from
// a date, a favorite, or a cover image. The catalogue is empty until launch.
const byNewest = (a, b) => Date.parse(b.releaseAt) - Date.parse(a.releaseAt);
const sorters = {
  date: byNewest,
  popularity: (a, b) => b.ownerCount - a.ownerCount,
  difficulty: (a, b) => a.difficulty - b.difficulty,
  genre: (a, b) => a.genre.localeCompare(b.genre),
};

export function storyShelves(episodes, favoriteSeries, ownedIds, sort, now = Date.now()) {
  const scheduled = [];
  const released = [];
  for (const episode of episodes) {
    const date = Date.parse(episode.releaseAt);
    if (!Number.isFinite(date)) continue;
    (date > now ? scheduled : released).push(episode);
  }
  scheduled.sort((a, b) => -byNewest(a, b));
  released.sort(byNewest);

  // Show the next scheduled cover first, then the latest release for each favorite.
  const favorites = [];
  for (const group of [scheduled, released]) {
    const remaining = new Set(favoriteSeries);
    for (const episode of group) {
      if (remaining.delete(episode.seriesId)) favorites.push(episode);
    }
  }
  const owned = released.filter(episode => ownedIds.has(episode.id));
  const compare = sorters[sort] || byNewest;
  const trending = released.sort((a, b) => compare(a, b) || byNewest(a, b));
  return { favorites, trending, owned };
}

const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function episodeCard(episode, sort, now, ownedIds, onOpen) {
  const upcoming = Date.parse(episode.releaseAt) > now;
  const accessible = !upcoming && ownedIds.has(episode.id);
  const item = document.createElement('li');
  const cover = new Image();
  cover.loading = 'lazy';
  cover.alt = '';
  cover.src = episode.cover;
  const title = document.createElement('strong');
  title.textContent = episode.title;
  const detail = document.createElement('small');
  const date = dateLabel.format(new Date(episode.releaseAt));
  const labels = {
    date,
    popularity: episode.ownerCount + (episode.ownerCount === 1 ? ' owner' : ' owners'),
    genre: episode.genre,
    difficulty: 'Level ' + episode.difficulty,
  };
  detail.textContent = upcoming ? 'Unavailable · Coming ' + date
    : labels[sort] + (accessible ? '' : ' · Unavailable');
  if (accessible && onOpen) {
    const open = document.createElement('button');
    open.type = 'button';
    open.append(cover, title, detail);
    open.addEventListener('click', () => onOpen(episode.id));
    item.append(open);
  } else {
    item.append(cover, title, detail);
  }
  return item;
}

export function setupStories({ episodes = [], favoriteSeries = [], ownedIds = [], onOpen } = {}) {
  const sort = document.getElementById('stories-sort');
  const owned = new Set(ownedIds);
  document.getElementById('stories-coming').hidden = episodes.length > 0;
  function render() {
    const now = Date.now();
    const shelves = storyShelves(episodes, favoriteSeries, owned, sort.value, now);
    for (const [name, items] of Object.entries(shelves)) {
      const list = document.getElementById('stories-' + name);
      const metric = name === 'trending' ? sort.value : 'date';
      list.replaceChildren(...items.map(item => episodeCard(item, metric, now, owned, onOpen)));
      list.hidden = items.length === 0;
      list.previousElementSibling.hidden = !list.hidden;
    }
  }
  sort.addEventListener('change', render);
  render();
  return render;
}
