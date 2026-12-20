import { isColoringLineArt } from './line-art.js';
import { collections, defaultBookId, isOfficialPage } from './coloring-pages.js';

const galleryFields = 'id,kind,book_id,page,thumbnail,updated,revision,favorite,finished_at,title,tags,coverage';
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
    bookId: item.bookId ?? defaultBookId,
    page: item.page,
    ...(isOfficialPage(item.bookId ?? defaultBookId, item.page) && { coverage: item.coverage }),
    art: item.art,
    title: item.title,
    tags: item.tags,
    drawing: item.kind === 'draft' ? item.drawing : undefined,
    sourceDraftId: item.kind === 'post' ? item.sourceDraftId : undefined,
    thumbnail: await thumbnail(item.art),
  };
}

function unpack(row, owner) {
  const item = {
    id: row.id, owner, kind: row.kind, bookId: row.book_id, page: row.page,
    art: row.art ?? row.thumbnail, revision: row.revision, updated: Number(row.updated),
    ...(isOfficialPage(row.book_id, row.page) && { coverage: row.coverage }),
    title: row.title ?? '', tags: row.tags ?? [],
    favorite: row.favorite, finishedAt: row.finished_at == null ? null : Number(row.finished_at),
  };
  if (row.kind === 'post') {
    item.postCaption = row.post_caption ?? item.title;
    item.postTags = row.post_tags ?? item.tags;
    item.removedAt = row.post_removed_at ?? null;
  }
  if (row.drawing) item.drawing = row.drawing;
  return item;
}

function sourceCredit(row) {
  if (!row?.original_owner_id) return {};
  return {
    originalTitle: row.original_title,
    originalOwner: 'supabase:' + row.original_owner_id,
    originalAuthorName: row.original_author_name,
    originalAuthorColor: row.original_author_color,
    originalAuthorSubscriber: row.original_author_subscriber === true,
    isRemix: row.is_remix === true,
    ownOriginalId: row.own_original_id ?? null,
  };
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

  async function officialPageFile(owner, source, action) {
    const { data, error } = await client.auth.getSession();
    const session = data?.session;
    if (error || !session?.user?.id || owner !== 'supabase:' + session.user.id) throw new Error('Sign in first.');
    const query = new URLSearchParams({ book: source.bookId, page: source.index, action, owner: session.user.id });
    const response = await fetch('/api/safari-page?' + query, {
      method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token },
    });
    if (!response.ok) throw new Error('Official page unavailable.', { cause: response.status });
    if (action !== 'png' && action !== 'thumbnail') return response.json();
    const image = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(image);
    });
  }

  async function blackLightFile(owner, id, action) {
    const { data, error } = await client.auth.getSession();
    const session = data?.session;
    if (error || !session?.user?.id || owner !== 'supabase:' + session.user.id) throw new Error('Sign in first.');
    const query = new URLSearchParams({ id, action, owner: session.user.id });
    const response = await fetch('/api/black-light?' + query, {
      method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token },
    });
    if (!response.ok) throw new Error('Black Light unavailable.', { cause: response.status });
    if (action === 'unlock' || action === 'own') return response.json();
    const blob = await response.blob();
    if (action === 'pdf') return blob;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function exchangeRequest(owner, spin) {
    await userId(owner);
    // No owner, date, plan or prize is accepted from the browser.
    const status = await dataOf(client.rpc(spin ? 'safari_spin_wheel' : 'safari_exchange_status'));
    return validateWallet(status, spin);
  }

  function validateWallet(status, spin = false) {
    const integer = (n, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
    if (!integer(status?.balance_quarters, 0) || !integer(status.royal_coins, 0) ||
        !['standard', 'explorer', 'cs-plus'].includes(status.plan) ||
        !integer(status.monthly_winnings, 0, 20) || !integer(status.spin_limit, 1, 5) ||
        ((spin || status.spin_reward !== null) && !integer(status.spin_reward, 1, 5)) ||
        (status.royal_spin_reward != null && ![0, 1, 2, 4, 5].includes(status.royal_spin_reward)) ||
        (status.royal_cycle_end !== undefined && !Number.isFinite(Date.parse(status.royal_cycle_end))) ||
        !Number.isFinite(Date.parse(status.next_spin_at)) || !Number.isFinite(Date.parse(status.expires_at))) {
      throw new Error('Invalid Exchange response.');
    }
    return status;
  }

  // Bind the quote to the artist who opened it, even if another tab signs in.
  // The database sets every price, award, timestamp and eligibility rule.
  async function purchase(owner, operation, args = {}) {
    const id = await userId(owner);
    const result = await dataOf(client.rpc(operation, { p_owner: id, ...args }));
    const wallet = validateWallet(result?.wallet);
    const granted = operation === 'safari_buy_neon' ? wallet.neon_owned === true :
      wallet.plan !== 'standard' && Number.isFinite(Date.parse(wallet.paid_until));
    if (!['purchased', 'owned', 'insufficient'].includes(result.status) ||
        (result.status !== 'insufficient' && !granted) ||
        (operation === 'safari_redeem_plus' && result.status === 'purchased' && wallet.plan !== 'cs-plus')) {
      throw new Error('Couldn’t confirm this purchase.');
    }
    return result;
  }

  async function redeemWildCard(owner, code) {
    const result = await accountCall(owner, 'safari_redeem_wild_card', { p_code: code.trim() });
    if (['invalid', 'expired', 'rate_limited', 'already_claimed', 'ineligible'].includes(result?.status)) return result;
    const amount = value => Number.isSafeInteger(value) && value >= 0;
    if (result?.status !== 'claimed' || !amount(result.tokens) || !result.tokens ||
        !amount(result.royal_coins) || !(result.remaining === null || amount(result.remaining)) ||
        ![null, 'share', 'private'].includes(result.message)) {
      throw new Error('Couldn’t confirm your Wild card reward.');
    }
    return result;
  }

  async function saveUploadedPage(owner, { id, image, width, height, title, colorableTemplate }, draft) {
    const artist = await userId(owner);
    checkImage(image, true);
    const item = await pack(draft);
    const results = await dataOf(client.rpc('safari_add_uploaded_page', {
      p_owner: artist, p_id: id, p_image: image, p_width: width, p_height: height, p_item: { ...item, originalTitle: title, colorableTemplate: colorableTemplate === true },
    }));
    return results.map(row => ({ ...row, updated: Number(row.updated), owner }));
  }

  async function pageSources(artist, ids) {
    const sources = new Map();
    const unique = [...new Set(ids)];
    for (let index = 0; index < unique.length; index += pageSize) {
      const rows = await dataOf(client.rpc('safari_gallery_page_sources', {
        p_owner: artist, p_ids: unique.slice(index, index + pageSize),
      }));
      for (const row of rows) sources.set(row.id, row);
    }
    return sources;
  }

  async function withSourceCredits(items, artist) {
    const ids = items.filter(item => item.bookId?.startsWith('uploaded-')).map(item => item.bookId.slice(9));
    const sources = await pageSources(artist, ids);
    return items.map(item => ({ ...item, ...sourceCredit(sources.get(item.bookId?.slice(9))) }));
  }

  async function getUploadedPage(owner, bookId, {projectId, fromColorThis = false} = {}) {
    const artist = await userId(owner);
    if (!/^uploaded-[0-9a-f-]{36}$/.test(bookId)) throw new Error('Invalid uploaded page.');
    const id = bookId.slice(9);
    let query;
    if (fromColorThis) {
      query = client.from('safari_color_this_library').select('image,width,height,color_this_title')
        .eq('owner_id', artist).eq('id', id).single();
    } else if (projectId) {
      query = client.rpc('safari_project_original', { p_owner: artist, p_project: projectId }).single();
    } else {
      query = client.from('safari_uploaded_pages').select('image,width,height,colorable_template,color_this_post')
        .eq('owner_id', artist).eq('id', id).single();
    }
    const [row, sources] = await Promise.all([dataOf(query), pageSources(artist, [id])]);
    const source = sources.get(id);
    if (!fromColorThis && row.colorable_template === null && !row.color_this_post) {
      // Older uploads predate line-art detection. Inspect only the owner's untouched original.
      const image = new Image();
      image.src = row.image;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = row.width;
      canvas.height = row.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      row.colorable_template = await accountCall(owner, 'safari_classify_uploaded_page', {
        p_owner: artist, p_id: id, p_colorable: isColoringLineArt(context.getImageData(0, 0, row.width, row.height)),
      });
    }
    return {
      ...row, ...source,
      colorable_template: source?.is_remix ? source.template_eligible === true : row.colorable_template === true,
    };
  }

  async function listUploadedPages(owner) {
    const artist = await userId(owner);
    const pages = [];
    let cursor;
    for (;;) {
      let query = client.from('safari_uploaded_pages').select('id,image,width,height,original_title,created_at')
        .eq('owner_id', artist).is('color_this_post', null).order('id').limit(pageSize);
      if (cursor) query = query.gt('id', cursor);
      const batch = await dataOf(query);
      pages.push(...batch.map(row => ({ ...row, title: row.original_title })));
      if (batch.length < pageSize) break;
      cursor = batch.at(-1).id;
    }
    return pages.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }

  async function getOwnPostSource(owner, postId) {
    const artist = await userId(owner);
    const row = await dataOf(client.from('safari_artworks').select('book_id')
      .eq('owner_id', artist).eq('id', postId).eq('kind', 'post')
      .eq('allow_template', true).is('post_removed_at', null).single());
    return row.book_id;
  }

  async function saveColorThis(owner, item) {
    const id = await userId(owner);
    return dataOf(client.rpc('safari_save_color_this', {
      p_owner: id, p_author: item.owner.slice('supabase:'.length), p_post: item.id,
    }));
  }

  async function listColorThis(owner) {
    const id = await userId(owner);
    const pages = [];
    // Seek by immutable copy ID, then show newest saves first.
    let cursor;
    for (;;) {
      let query = client.from('safari_color_this_library').select('id,image,color_this_title,color_this_saved_at')
        .eq('owner_id', id).order('id').limit(pageSize);
      if (cursor) query = query.gt('id', cursor);
      const batch = await dataOf(query);
      pages.push(...batch.map(row => ({ id: row.id, image: row.image, title: row.color_this_title, savedAt: row.color_this_saved_at })));
      if (batch.length < pageSize) break;
      cursor = batch.at(-1).id;
    }
    return pages.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  }

  async function removeColorThis(owner, pageId) {
    const id = await userId(owner);
    await dataOf(client.rpc('safari_remove_color_this', { p_owner: id, p_page: pageId }));
  }

  async function sharedTemplate(owner, item) {
    const rows = await accountCall(owner, 'safari_shared_template', {
      p_author: item.owner.slice('supabase:'.length), p_post: item.id,
    });
    if (!rows?.length) throw new Error('This page is no longer available to color.');
    return rows[0];
  }

  async function tracerStatus(owner) {
    try {
      await userId(owner);
      const { data, error } = await client.auth.getSession();
      const token = data?.session?.access_token;
      if (error || !token || 'supabase:' + data.session.user?.id !== owner) return false;
      const response = await fetch('/api/tracer-status', {
        method: 'GET', headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store', signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return false;
      return (await response.json()).open === true;
    } catch { return false; }
  }

  async function listArtwork(owner) {
    const id = await userId(owner);
    const items = [];
    // Seek on the immutable primary key so concurrent saves cannot shift a page.
    let cursor;
    for (;;) {
      let query = client.from('safari_artworks').select(galleryFields + ',post_caption,post_tags,post_removed_at')
        .eq('owner_id', id).order('id').limit(pageSize);
      if (cursor) query = query.gt('id', cursor);
      const rows = await dataOf(query);
      items.push(...rows.map(row => unpack(row, owner)));
      if (rows.length < pageSize) break;
      cursor = rows.at(-1).id;
    }
    return withSourceCredits(items.sort((a, b) => b.updated - a.updated), id);
  }

  async function listCurrentProjects(owner) {
    const id = await userId(owner);
    // Filter before limiting so posts and completed pictures never take a slot.
    let query = client.from('safari_artworks').select(galleryFields)
      .eq('owner_id', id).eq('kind', 'draft').is('finished_at', null);
    for (const [bookId, book] of Object.entries(collections)) {
      if (book.exploreOnly) query = query.neq('book_id', bookId);
    }
    const rows = await dataOf(query.order('updated', { ascending: false }).limit(3));
    return rows.map(row => unpack(row, owner));
  }

  async function fetchArtwork(owner, itemOrId, draftOnly) {
    const id = await userId(owner);
    const artworkId = typeof itemOrId === 'string' ? itemOrId : itemOrId.id;
    let query = client.from('safari_artworks').select(galleryFields + ',art,drawing,post_caption,post_tags,post_removed_at')
      .eq('owner_id', id).eq('id', artworkId);
    if (draftOnly) query = query.eq('kind', 'draft');
    const [item] = await withSourceCredits([unpack(await dataOf(query.single()), owner)], id);
    return item;
  }

  async function saveArtworks(owner, items, allowTemplate = false) {
    const id = await userId(owner);
    if (!items.length) throw new Error('Choose a picture to save.');
    const packed = await Promise.all(items.map(pack));
    const results = items.length === 1 && items[0].kind === 'post'
      ? await dataOf(client.rpc('safari_publish_artwork', { p_owner: id, p_item: packed[0], p_allow_template: allowTemplate }))
      : await dataOf(client.rpc('safari_save_artworks_v3', { p_owner: id, p_items: packed }));
    return results.map(row => ({ ...row, updated: Number(row.updated), owner }));
  }

  function feedItem(row) {
    return {
      id: row.id, kind: 'post', owner: 'supabase:' + row.owner_id, bookId: row.book_id,
      page: row.page, updated: Number(row.updated), revision: row.revision, ...sourceCredit(row),
      authorName: row.author_name, authorColor: row.author_color, authorPlus: row.author_plus, authorSubscriber: row.author_subscriber === true,
      postCaption: row.caption, postTags: row.tags, title: row.caption, tags: row.tags,
      art: row.art ?? row.thumbnail, myReaction: row.my_reaction, allowTemplate: row.allow_template, colorThisReady: row.color_this_ready, templateEligible: row.template_eligible === true,
    };
  }

  async function listFeed(owner, author, cursor) {
    const size = 12;
    const rows = await accountCall(owner, 'safari_home_feed', {
      p_author: author, p_before_updated: cursor?.updated ?? null,
      p_before_owner: cursor?.owner_id ?? null, p_before_id: cursor?.id ?? null, p_limit: size + 1,
    });
    const items = rows.slice(0, size).map(feedItem);
    return { items, next: rows.length > size ? rows[size - 1] : null };
  }

  async function getFeedPost(owner, item) {
    const rows = await accountCall(owner, 'safari_home_post', {
      p_author: item.owner.slice('supabase:'.length), p_post: item.id,
    });
    if (!rows?.length) throw new Error('Post unavailable.');
    const row = rows[0];
    return { ...item, ...sourceCredit(row), art: row.art, title: row.caption, tags: row.tags,
      postCaption: row.caption, postTags: row.tags, allowTemplate: row.allow_template === true, colorThisReady: row.color_this_ready,
      templateEligible: row.template_eligible === true };
  }

  async function deleteProject(owner, artworkId, revision) {
    const id = await userId(owner);
    await dataOf(client.rpc('safari_delete_project', { p_owner: id, p_id: artworkId, p_revision: revision }));
  }

  async function managePost(owner, artworkId, revision, patch) {
    const id = await userId(owner);
    if (typeof patch.allowTemplate === 'boolean') {
      await dataOf(client.rpc('safari_set_template_sharing', {
        p_owner: id, p_post: artworkId, p_revision: revision, p_allow_template: patch.allowTemplate,
      }));
      return;
    }
    if (patch.remove !== true) throw new Error('Published posts cannot be edited.');
    await dataOf(client.rpc('safari_manage_post', {
      p_owner: id, p_id: artworkId, p_revision: revision, p_patch: { remove: true },
    }));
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

  async function creationCodesEnabled(owner) {
    try {
      await userId(owner);
      return (await dataOf(client.rpc('safari_creations_enabled'))) === true;
    } catch {
      // Stay locked when the account or the service cannot be reached.
      return null;
    }
  }

  async function creationCode(owner, operation, code) {
    await userId(owner);
    return (await dataOf(client.rpc(operation, { p_code: code }))) === true;
  }

  async function accountCall(owner, operation, args = {}) {
    await userId(owner);
    return dataOf(client.rpc(operation, args));
  }

  return {
    async welcomeTour(owner, step) {
      const id = await userId(owner);
      return dataOf(client.rpc('safari_welcome_tour', { p_owner: id, p_step: step }));
    },
    progress: owner => accountCall(owner, 'safari_artist_progress'),
    getAvatar: owner => accountCall(owner, 'safari_my_avatar'),
    saveAvatar: (owner, avatar) => accountCall(owner, 'safari_save_avatar', { p_avatar: avatar }),
    react: (viewer, item, reaction) => accountCall(viewer, 'safari_react_to_post', {
      p_author: item.owner.slice('supabase:'.length), p_post: item.id, p_reaction: reaction,
    }),
    listMyPosts: (owner, cursor, limit) => accountCall(owner, 'safari_my_posts', {
      p_before_updated: cursor?.updated ?? null, p_before_id: cursor?.id ?? null, p_limit: limit,
    }),
    listNotifications: (owner, cursor, limit) => accountCall(owner, 'safari_my_notifications', {
      p_before_id: cursor?.id ?? null, p_limit: limit,
    }),
    readNotifications: (owner, through) => accountCall(owner, 'safari_read_notifications', { p_through_id: through }),
    listFeed, getFeedPost, getOwnPostSource,
    managePost, deleteProject, redeemWildCard,
    blackLightFile, officialPageFile,
    listOfficialUnlocks: owner => accountCall(owner, 'safari_unlocked_book_pages', { p_owner: owner.slice('supabase:'.length) }),
    blackLightAccess: async owner => dataOf(client.rpc('safari_black_light_access', { p_owner: await userId(owner) })),
    exchangeStatus: owner => exchangeRequest(owner, false),
    buyNeon: (owner, currency) => purchase(owner, 'safari_buy_neon', { p_currency: currency }),
    redeemPlus: owner => purchase(owner, 'safari_redeem_plus'),
    spinWheel: owner => exchangeRequest(owner, true),
    creationCodesEnabled,
    setCreationCode: (owner, code) => creationCode(owner, 'safari_set_creation_code', code),
    unlockCreations: (owner, code) => creationCode(owner, 'safari_unlock_creations', code),
    saveUploadedPage, getUploadedPage, listUploadedPages, sharedTemplate, saveColorThis, listColorThis, removeColorThis, tracerStatus, listCurrentProjects, listDinerPages, saveDinerPage, followedCollections, followCollection, listArtwork, getArtwork, getDrawing, saveArtworks, updateArtworkDetails, getArtistProfile, saveArtistProfile, recordBookOpened, importLegacy };
}
