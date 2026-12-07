// Read existing previews for transfer into an authenticated server account.
let database;

function openDatabase() {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open('color-safari-artwork', 2);
    request.onupgradeneeded = event => {
      const db = request.result;
      if (event.oldVersion < 1) {
        const artwork = db.createObjectStore('artwork', { keyPath: ['owner', 'id'] });
        artwork.createIndex('owner', 'owner');
      }
      db.createObjectStore('artists', { keyPath: 'owner' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(storeName, mode, operation) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, mode);
  const completion = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error ?? new Error('Local storage transaction was interrupted.'));
  });
  try {
    const [value] = await Promise.all([operation(tx.objectStore(storeName)), completion]);
    return value;
  } catch (error) {
    try { tx.abort(); } catch { /* The transaction already ended. */ }
    throw error;
  }
}

export async function listArtwork(owner) {
  if (!owner) return [];
  const items = await transact('artwork', 'readonly', store => result(store.index('owner').getAll(owner)));
  return items.sort((first, second) => second.updated - first.updated);
}

export function getArtistProfile(owner) {
  return transact('artists', 'readonly', store => result(store.get(owner)));
}
