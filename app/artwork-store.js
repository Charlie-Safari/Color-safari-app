let database;

function openDatabase() {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open('color-safari-artwork', 1);
    request.onupgradeneeded = () => {
      const artwork = request.result.createObjectStore('artwork', { keyPath: ['owner', 'id'] });
      artwork.createIndex('owner', 'owner');
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        database = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function transact(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('artwork', mode);
    let request;
    try {
      request = operation(transaction.objectStore('artwork'));
    } catch (error) {
      transaction.abort();
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error ?? request.error);
  });
}

export async function listArtwork(owner) {
  if (!owner) return [];
  const items = await transact('readonly', store => store.index('owner').getAll(owner));
  return items.sort((first, second) => second.updated - first.updated);
}

export async function saveArtworks(owner, items) {
  if (!owner || !items.length) throw new Error('An account and artwork are required.');
  const updated = Date.now();
  const records = items.map(item => ({ ...item, owner, id: item.id ?? crypto.randomUUID(), updated }));
  await transact('readwrite', store => {
    let request;
    for (const record of records) request = store.put(record);
    return request;
  });
  return records;
}
