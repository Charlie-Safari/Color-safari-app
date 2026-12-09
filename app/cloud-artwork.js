const galleryFields = 'id,kind,book_id,page,thumbnail,updated,revision,favorite,finished_at,title,tags';
const pageSize = 24;
const imageLimit = 8 * 1024 * 1024;

function checkImage(value, pngOnly = false) {
  const png = typeof value === 'string' && value.startsWith('data:image/png;base64,iVBORw0KGgo');
  const jpeg = typeof value === 'string' && value.startsWith('data:image/jpeg;base64,/9j/');
  if ((!png && (pngOnly || !jpeg)) || value.length > imageLimit) {
    throw new Error('This picture is too large or has an unsupported format.');
  }
}

async function thumbnail(art) {
  const image = new Image();
  image.src = art;
  await image.decode();
  const scale = Math.min(1, 520 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

async function pack(item) {
  checkImage(item.art);
  if (item.kind === 'draft') {
    checkImage(item.drawing?.ink, true);
    if (!Array.isArray(item.drawing.fills)) checkImage(item.drawing.fills, true);
  }
  return {
    id: item.id ?? crypto.randomUUID(),
    revision: item.revision,
    kind: item.kind,
    bookId: item.bookId ?? 'jungle-safari',
    page: item.page,
    art: item.art,
    title: item.title,
    tags: item.tags,
    drawing: item.kind === 'draft' ? item.drawing : undefined,
    thumbnail: await thumbnail(item.art),
  };
}

function unpack(row, owner) {
  const item = {
    id: row.id, owner, kind: row.kind, bookId: row.book_id, page: row.page,
    art: row.art ?? row.thumbnail, revision: row.revision, updated: Number(row.updated),
    title: row.title ?? '', tags: row.tags ?? [],
    favorite: row.favorite, finishedAt: row.finished_at == null ? null : Number(row.finished_at),
  };
  if (row.drawing) item.drawing = row.drawing;
  return item;
}

async function dataOf(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export function createCloudArtwork(client) {
  async function userId(owner) {
    const { data, error } = await client.auth.getSession();
    const id = data?.session?.user?.id;
    if (error || !id || owner !== 'supabase:' + id) throw new Error('Sign in to this artist account.');
    return id;
  }

  async function listArtwork(owner) {
    const id = await userId(owner);
    const items = [];
    // Seek on the immutable primary key so concurrent saves cannot shift a page.
    let cursor;
    for (;;) {
      let query = client.from('safari_artworks').select(galleryFields)
        .eq('owner_id', id).order('id').limit(pageSize);
      if (cursor) query = query.gt('id', cursor);
      const rows = await dataOf(query);
      items.push(...rows.map(row => unpack(row, owner)));
      if (rows.length < pageSize) break;
      cursor = rows.at(-1).id;
    }
    return items.sort((a, b) => b.updated - a.updated);
  }

  async function fetchArtwork(owner, itemOrId, draftOnly) {
    const id = await userId(owner);
    const artworkId = typeof itemOrId === 'string' ? itemOrId : itemOrId.id;
    let query = client.from('safari_artworks').select(galleryFields + ',art,drawing')
      .eq('owner_id', id).eq('id', artworkId);
    if (draftOnly) query = query.eq('kind', 'draft');
    return unpack(await dataOf(query.single()), owner);
  }

  async function saveArtworks(owner, items) {
    const id = await userId(owner);
    if (!items.length) throw new Error('Choose a picture to save.');
    const packed = await Promise.all(items.map(pack));
    const results = await dataOf(client.rpc('safari_save_artworks_v2', { p_owner: id, p_items: packed }));
    return results.map(row => ({ ...row, updated: Number(row.updated), owner }));
  }

  async function updateArtworkDetails(owner, artworkId, patch) {
    const id = await userId(owner);
    await dataOf(client.rpc('safari_update_artwork', { p_owner: id, p_id: artworkId, p_patch: patch }));
  }

  async function getArtistProfile(owner) {
    const id = await userId(owner);
    const [artist, books, cards] = await Promise.all([
      dataOf(client.from('safari_artists').select('display_name,avatar').eq('owner_id', id).maybeSingle()),
      dataOf(client.from('safari_book_visits').select('book_id').eq('owner_id', id)),
      // A collection read failure should leave the artwork gallery available.
      dataOf(client.from('safari_trading_cards').select('card_id').eq('owner_id', id)).catch(() => null),
    ]);
    return { owner, displayName: artist?.display_name, avatar: artist?.avatar, exploredBooks: books.map(b => b.book_id),
      earnedCards: cards?.map(card => card.card_id) ?? null };
  }

  async function saveArtistProfile(owner, { displayName, avatar }) {
    const id = await userId(owner);
    await dataOf(client.rpc('safari_save_artist', { p_owner: id, p_display_name: displayName, p_avatar: avatar }));
    return getArtistProfile(owner);
  }

  async function followedCollections(owner) {
    const id = await userId(owner);
    const rows = await dataOf(client.from('safari_collection_follows').select('collection_id').eq('owner_id', id));
    return new Set(rows.map(row => row.collection_id));
  }

  async function followCollection(owner, collectionId, follow) {
    const id = await userId(owner);
    await dataOf(client.rpc('safari_follow_collection', { p_owner: id, p_collection_id: collectionId, p_follow: follow }));
  }

  async function recordBookOpened(owner, bookId) {
    const id = await userId(owner);
    await dataOf(client.rpc('safari_record_book', { p_owner: id, p_book_id: bookId }));
  }

  async function importLegacy(owner, items, profile, sourceId) {
    const id = await userId(owner);
    const done = await dataOf(client.from('safari_import_sources').select('source_id')
      .eq('owner_id', id).eq('source_id', sourceId).maybeSingle());
    if (done) return;
    // Each request has at most one full image. An interrupted import can be
    // retried because legacy IDs are stable and the server only inserts them.
    for (const item of items) {
      if (!item.id) throw new Error('A saved picture is missing its archive ID.');
      const packed = await pack(item);
      await dataOf(client.rpc('safari_import_legacy', {
        p_owner: id, p_source: sourceId,
        p_items: [{ ...packed, updated: item.updated, favorite: item.favorite, finishedAt: item.finishedAt }],
        p_profile: null, p_finish: false,
      }));
    }
    await dataOf(client.rpc('safari_import_legacy', {
      p_owner: id, p_source: sourceId, p_items: [], p_finish: true,
      p_profile: profile ? { displayName: profile.displayName, avatar: profile.avatar, exploredBooks: profile.exploredBooks ?? [] } : null,
    }));
  }

  const getArtwork = (owner, itemOrId) => fetchArtwork(owner, itemOrId, false);
  const getDrawing = (owner, itemOrId) => fetchArtwork(owner, itemOrId, true);
  async function listDinerPages(owner) {
    const id = await userId(owner);
    return dataOf(client.from('safari_diner_pages').select('id,title')
      .eq('owner_id', id).order('created_at', { ascending: false }));
  }

  async function saveDinerPage(owner, { id, title }) {
    const artist = await userId(owner);
    await dataOf(client.rpc('safari_save_diner_page', { p_owner: artist, p_id: id, p_title: title }));
  }

  return { listDinerPages, saveDinerPage, followedCollections, followCollection, listArtwork, getArtwork, getDrawing, saveArtworks, updateArtworkDetails, getArtistProfile, saveArtistProfile, recordBookOpened, importLegacy };
}
