// These profiles and sessions belong to this browser. They are not Supabase identities.
const databaseName = 'color-safari-device-accounts';
const iterations = 600_000;
const tiers = new Set(['kinder', 'explorer', 'adventurer', 'seeker']);

function accountError(code) {
  return Object.assign(new Error(code), { code });
}

function normalizeUsername(value) {
  if (typeof value !== 'string') throw accountError('invalid_username');
  const username = value.normalize('NFKC');
  const display = username.trim();
  if (display.length < 3 || display.length > 40 || /[@\p{Cc}\p{Cf}]/u.test(username)) {
    throw accountError('invalid_username');
  }
  return { display, key: display.toLowerCase().normalize('NFKC') };
}

function validPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

async function deriveVerifier(password, salt, rounds) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
    key,
    256,
  );
  return new Uint8Array(bits);
}

function matchesVerifier(actual, expected) {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual[index] ^ expected[index];
  }
  return difference === 0;
}

function publicProfile(record) {
  return {
    id: record.id,
    user_metadata: {
      username: record.username,
      username_color: record.color,
      signup_age_tier: record.tier,
    },
  };
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('accounts', { keyPath: 'key' });
      request.result.createObjectStore('session');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withDatabase(operation) {
  const database = await openDatabase();
  try {
    return await operation(database);
  } finally {
    database.close();
  }
}

function completed(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Device account transaction failed'));
  });
}

async function readAccount(database, key) {
  const transaction = database.transaction('accounts');
  const request = transaction.objectStore('accounts').get(key);
  await completed(transaction);
  return request.result;
}

export function createDeviceAccounts() {
  return {
    async create({ username, password, color, tier }) {
      const { display, key } = normalizeUsername(username);
      if (!validPassword(password)) throw accountError('weak_password');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const verifier = await deriveVerifier(password, salt, iterations);
      const record = {
        id: crypto.randomUUID(),
        key,
        username: display,
        color: typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : '#244b38',
        tier: tiers.has(tier) ? tier : undefined,
        salt,
        verifier,
        iterations,
      };

      try {
        await withDatabase(async database => {
          const transaction = database.transaction(['accounts', 'session'], 'readwrite');
          transaction.objectStore('accounts').add(record);
          transaction.objectStore('session').put(key, 'active');
          await completed(transaction);
        });
      } catch (error) {
        if (error?.name === 'ConstraintError') throw accountError('username_taken');
        throw error;
      }
      return publicProfile(record);
    },

    async signIn(username, password) {
      let key;
      try {
        ({ key } = normalizeUsername(username));
      } catch {
        throw accountError('invalid_credentials');
      }
      if (!validPassword(password)) throw accountError('invalid_credentials');

      return withDatabase(async database => {
        const record = await readAccount(database, key);
        if (!record) throw accountError('invalid_credentials');
        const verifier = await deriveVerifier(password, record.salt, record.iterations);
        if (!matchesVerifier(verifier, record.verifier)) throw accountError('invalid_credentials');

        const transaction = database.transaction('session', 'readwrite');
        transaction.objectStore('session').put(key, 'active');
        await completed(transaction);
        return publicProfile(record);
      });
    },

    async restore() {
      return withDatabase(async database => {
        const transaction = database.transaction(['accounts', 'session']);
        const session = transaction.objectStore('session').get('active');
        let account;
        session.onsuccess = () => {
          if (session.result !== undefined) account = transaction.objectStore('accounts').get(session.result);
        };
        await completed(transaction);
        return account?.result ? publicProfile(account.result) : null;
      });
    },

    async signOut() {
      await withDatabase(async database => {
        const transaction = database.transaction('session', 'readwrite');
        transaction.objectStore('session').delete('active');
        await completed(transaction);
      });
    },
  };
}
