// Login names are stable, while an artist can change the name displayed on their profile.
export function normalizeUsername(value) {
  const normalized = typeof value === 'string' ? value.normalize('NFKC') : '';
  const display = normalized.trim();
  if (display.length < 3 || display.length > 40 || /[@\p{Cc}\p{Cf}\p{Cs}]/u.test(normalized)) {
    throw Object.assign(new Error('invalid_username'), { code: 'invalid_username' });
  }
  return { display, key: display.toLowerCase().normalize('NFKC') };
}

export async function usernameEmail(value) {
  const { key } = normalizeUsername(value);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return hex + '@accounts.colorsafari.invalid';
}
