import { createClient } from '@supabase/supabase-js';

const $ = id => document.getElementById(id);
const loginForm = $('login-form');
const loginView = $('login-view');
const homeView = $('home-view');
const emailField = $('email');
const passwordField = $('password');
const passwordToggle = $('show-password');
const loginButton = $('login-button');
const signoutButton = $('signout');
const accountName = $('account-name');
const status = $('auth-status');
const config = __SUPABASE_CONFIG__;

let busy = false;
let signoutRevision = 0;

function setBusy(value) {
  busy = value;
  for (const control of [emailField, passwordField, passwordToggle, loginButton, signoutButton]) {
    control.disabled = value;
  }
  loginForm.setAttribute('aria-busy', String(value));
}

function showStatus(message = '', error = false) {
  status.textContent = message;
  status.classList.toggle('auth-error', error);
}

function showPassword(visible) {
  passwordField.type = visible ? 'text' : 'password';
  passwordToggle.textContent = visible ? 'Hide' : 'Show';
  passwordToggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  passwordToggle.setAttribute('aria-pressed', String(visible));
}

function showLogin(focus = false) {
  homeView.hidden = true;
  loginView.hidden = false;
  accountName.hidden = true;
  accountName.textContent = '';
  accountName.style.removeProperty('color');
  document.title = 'Log in · Color Safari';
  if (focus) loginView.querySelector('h1').focus();
}

function showHome(user, focus = false) {
  const { username, username_color: color } = user.user_metadata ?? {};
  if (typeof username === 'string' && username.trim()) {
    accountName.textContent = username.trim().slice(0, 40);
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      accountName.style.color = color;
    }
    accountName.hidden = false;
  }
  loginForm.reset();
  showPassword(false);
  loginView.hidden = true;
  homeView.hidden = false;
  document.title = 'Color Safari';
  if (focus) homeView.querySelector('h1').focus();
}

function loginError(error) {
  switch (error.code) {
    case 'invalid_credentials': return 'Check your email and password and try again.';
    case 'email_not_confirmed': return 'Confirm your email address before logging in.';
    case 'over_request_rate_limit': return 'Too many attempts. Wait a moment and try again.';
    default: return 'We couldn’t log you in right now. Try again in a moment.';
  }
}

async function verifiedUser(auth) {
  const { data, error } = await auth.getUser();
  if (error || !data.user) throw error ?? new Error('Missing authenticated user');
  return data.user;
}

async function connectAuth(auth) {
  auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') {
      signoutRevision += 1;
      if (!homeView.hidden) showLogin(true);
    }
  });

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !loginForm.reportValidity()) return;
    setBusy(true);
    const revision = signoutRevision;
    showStatus('Logging in…');
    try {
      const { error } = await auth.signInWithPassword({ email: emailField.value.trim(), password: passwordField.value });
      if (error) throw error;
      const user = await verifiedUser(auth);
      if (revision === signoutRevision) showHome(user, true);
      showStatus();
    } catch (error) {
      showStatus(loginError(error), true);
    } finally {
      passwordField.value = '';
      showPassword(false);
      setBusy(false);
    }
  });

  signoutButton.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    showStatus('Signing out…');
    try {
      const { error } = await auth.signOut({ scope: 'local' });
      if (error) throw error;
      if (!homeView.hidden) showLogin(true);
      showStatus();
    } catch {
      showStatus(homeView.hidden
        ? 'Signed out in this browser. Supabase couldn’t confirm session revocation.'
        : 'We couldn’t sign you out. Try again.', true);
    } finally {
      setBusy(false);
    }
  });

  setBusy(true);
  const revision = signoutRevision;
  showStatus('Checking your session…');
  try {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    if (data.session) {
      const user = await verifiedUser(auth);
      if (revision === signoutRevision) showHome(user);
    }
    showStatus();
  } catch {
    showStatus('We couldn’t restore your session. Please log in again.', true);
  } finally {
    setBusy(false);
  }
}

// Retire the old local preview flags. Supabase manages the real session.
try {
  localStorage.removeItem('color-safari-onboarding-preview-v1');
  localStorage.removeItem('color-safari-username-color-preview-v1');
} catch {
  // Browser storage may be unavailable.
}

loginForm.addEventListener('submit', event => event.preventDefault());
passwordToggle.addEventListener('click', () => showPassword(passwordField.type === 'password'));
if (!window.isSecureContext) {
  showStatus('Open the app on localhost or HTTPS to log in.', true);
} else if (config) {
  const auth = createClient(config.url, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }).auth;
  void connectAuth(auth);
} else {
  showStatus('Sign-in is unavailable because Supabase hasn’t been configured.', true);
}
