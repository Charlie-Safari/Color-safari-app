// Read-only access to username accounts created by the browser-only preview.
import { normalizeUsername } from './username-identity.js';

const databaseName = 'color-safari-device-accounts';
const accountError = code => Object.assign(new Error(code), { code });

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
    created_at: record.createdAt,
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

export function hasLegacyAccounts() {
  return withDatabase(async database => {
    const tx = database.transaction('accounts');
    const request = tx.objectStore('accounts').count();
    await completed(tx);
    return request.result > 0;
  });
}

export async function verifyLegacyAccount(username, password) {
  if (!validPassword(password)) throw accountError('invalid_credentials');
  const { key } = normalizeUsername(username);
  return withDatabase(async database => {
    const record = await readAccount(database, key);
    if (!record) throw accountError('invalid_credentials');
    const verifier = await deriveVerifier(password, record.salt, record.iterations);
    if (!matchesVerifier(verifier, record.verifier)) throw accountError('invalid_credentials');
    return publicProfile(record);
  });
}
