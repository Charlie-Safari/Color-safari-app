import { createClient } from '@supabase/supabase-js';
import { hasLegacyAccounts, verifyLegacyAccount } from './device-accounts.js';
import { createCloudArtwork } from './cloud-artwork.js';
import { usernameEmail } from './username-identity.js';
import { createLegacyTransfer, importArchive } from './legacy-transfer.js';
import { createSignup } from './signup.js';
import { createWorkspace } from './workspace.js';

const $ = id => document.getElementById(id);
const loginForm = $('login-form');
const landing = $('landing-view');
const entranceHome = $('entrance-home');
const loginView = $('login-view');
const loginOpen = $('login-open');
const loginBack = $('login-back');
const loginApple = $('login-apple');
const loginGoogle = $('login-google');
const loginIdentityLabel = $('login-identity-label');
const loginModeToggle = $('login-mode-toggle');
const usernameLoginNote = $('username-login-note');
const entrance = $('entrance-view');
const emailField = $('email');
const passwordField = $('password');
const passwordToggle = $('show-password');
const loginButton = $('login-button');
const exploreAsGuest = $('explore-as-guest');
const signoutButton = $('signout');
const loginStatus = $('auth-status');
const workspaceStatus = $('workspace-status');
const signupLoading = $('signup-loading');
const signupLoadingArt = $('signup-loading-art');
const config = __SUPABASE_CONFIG__;
const client = config && window.isSecureContext ? createClient(config.url, config.publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, flowType: 'pkce', detectSessionInUrl: true },
}) : null;
const auth = client?.auth;
const cloud = client && createCloudArtwork(client);
const workspace = createWorkspace({ cloud, onLogin: () => showLogin(true), onStartPage: restartEntrance });
const transfer = createLegacyTransfer({ cloud, getOwner: () => currentUser && 'supabase:' + currentUser.id, onImported: workspace.refreshArtwork });
const connectLegacy = $('connect-legacy');

let busy = false;
let signoutRevision = 0;
let emailLogin = false;
let currentUser;
let legacyAvailable = false;
let signupLoadingTimer;
let welcomePlaying = false;

function prepareGiraffe() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  signupLoadingArt.src = reducedMotion ? 'assets/giraffe-disco.png' : 'assets/giraffe-disco.gif';
}

function startSignupLoading() {
  signupLoadingTimer = window.setTimeout(() => {
    prepareGiraffe();
    signupLoading.showModal();
  }, 250);
}

function stopSignupLoading() {
  window.clearTimeout(signupLoadingTimer);
  if (signupLoading.open) signupLoading.close();
}

async function playWelcome() {
  welcomePlaying = true;
  try {
    signupLoading.showModal();
    await new Promise(resolve => window.setTimeout(resolve, 7000));
  } finally {
    welcomePlaying = false;
    stopSignupLoading();
  }
}

function syncLoginFields() {
  const unavailable = busy || !auth;
  for (const control of [emailField, passwordField, passwordToggle, loginButton]) {
    control.disabled = unavailable;
  }
}

function setBusy(value) {
  busy = value;
  for (const control of [entranceHome, loginOpen, loginBack, loginModeToggle, loginApple, loginGoogle, exploreAsGuest, signoutButton]) {
    control.disabled = value;
  }
  syncLoginFields();
  connectLegacy.disabled = value || !auth;
  loginForm.setAttribute('aria-busy', String(value));
  signup.setBusy(value);
}

function showStatus(message = '', error = false) {
  const inWorkspace = workspace.isOpen();
  const status = inWorkspace ? workspaceStatus : loginStatus;
  const inactiveStatus = inWorkspace ? loginStatus : workspaceStatus;
  inactiveStatus.textContent = '';
  status.textContent = message;
  status.classList.toggle('auth-error', error);
}

function showPassword(visible) {
  passwordField.type = visible ? 'text' : 'password';
  passwordToggle.textContent = visible ? 'Hide' : 'Show';
  passwordToggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  passwordToggle.setAttribute('aria-pressed', String(visible));
}

function setLoginMode(useEmail) {
  emailLogin = useEmail;
  loginForm.reset();
  showPassword(false);
  loginIdentityLabel.textContent = useEmail ? 'Email' : 'Username';
  emailField.type = useEmail ? 'email' : 'text';
  emailField.placeholder = useEmail ? 'explorer@example.com' : 'Your username';
  loginModeToggle.textContent = useEmail ? 'Use username instead' : 'Use email instead';
  usernameLoginNote.hidden = useEmail;
  connectLegacy.hidden = useEmail || !legacyAvailable;
  syncLoginFields();
}

function showLanding(focus = false) {
  currentUser = undefined;
  transfer.reset();
  workspace.close();
  signup.reset();
  loginForm.reset();
  showPassword(false);
  entrance.hidden = false;
  landing.hidden = false;
  loginView.hidden = true;
  document.title = 'Color Safari';
  if (focus) $('get-started').focus();
}

function restartEntrance() {
  if (busy) return;
  showLanding(true);
  showStatus();
}

function showLogin(focus = false, useEmail = false) {
  currentUser = undefined;
  transfer.reset();
  workspace.close();
  signup.reset();
  entrance.hidden = false;
  landing.hidden = true;
  loginView.hidden = false;
  setLoginMode(useEmail);
  document.title = 'Log in · Color Safari';
  if (focus) loginView.querySelector('h1').focus();
}

function openWorkspace(user, options = {}) {
  transfer.reset();
  currentUser = user;
  loginForm.reset();
  showPassword(false);
  signup.reset();
  entrance.hidden = true;
  workspace.open(user, { ...options, provider: user ? 'supabase' : undefined });
  if (!user) return;
  if (legacyAvailable) transfer.show();

  // Old Supabase saves already belonged to this verified UUID in this browser.
  const owner = 'supabase:' + user.id;
  void importArchive(cloud, owner, owner).then(imported => {
    if (imported && currentUser?.id === user.id) return workspace.refreshArtwork();
  }).catch(() => {
    if (currentUser?.id === user.id) {
      $('workspace-status').textContent = 'Earlier saves on this device couldn’t transfer. Sign in again here to retry.';
    }
  });
}

function loginError(error, withEmail) {
  switch (error.code) {
    case 'invalid_username':
    case 'invalid_credentials': return withEmail
      ? 'Check your email and password and try again.'
      : 'Check your username and password and try again.';
    case 'email_not_confirmed': return 'Confirm your email address before logging in.';
    case 'over_request_rate_limit': return 'Too many attempts. Wait a moment and try again.';
    default: return 'We couldn’t log you in right now. Try again in a moment.';
  }
}

function signupError(error) {
  switch (error.code) {
    case 'username_taken': return 'That username is already taken. Choose another or log in.';
    case 'invalid_username': return 'Choose a nickname of 3 to 40 characters without an @ sign.';
    case 'weak_password': return 'Use a password with 8 to 128 characters.';
    case 'rate_limit': return 'Too many signup attempts. Please try again later.';
    case 'unavailable': return 'Account creation is unavailable right now. Please try again later.';
    default: return 'We couldn’t create your account. Check your connection and try again.';
  }
}

async function verifiedUser(auth) {
  const { data, error } = await auth.getUser();
  if (error || !data.user) throw error ?? new Error('Missing authenticated user');
  return data.user;
}

async function registerUsername(credentials) {
  const response = await fetch('/api/username-signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  if (!response.ok) {
    const { code } = await response.json().catch(() => ({}));
    throw Object.assign(new Error('Registration failed.'), { code: code ?? 'unavailable' });
  }
}

async function signIn(identity, password, withEmail = false) {
  const email = withEmail ? identity : await usernameEmail(identity);
  const { error } = await auth.signInWithPassword({ email, password });
  if (error) throw error;
  return verifiedUser(auth);
}

const signup = createSignup({
  onOpen() {
    landing.hidden = true;
    loginView.hidden = true;
    loginForm.reset();
    showPassword(false);
    document.title = 'Create an account · Color Safari';
    showStatus();
  },
  onBack(fromLanding) {
    if (fromLanding) showLanding(true);
    else showLogin(true);
    showStatus();
  },
  async onSubmit(credentials) {
    if (busy) return;
    if (!window.isSecureContext) {
      showStatus('Open the app on localhost or HTTPS to create an account.', true);
      return;
    }
    if (!auth) { showStatus('Online accounts are unavailable right now.', true); return; }
    const revision = signoutRevision;
    setBusy(true);
    showStatus('Creating your account…');
    prepareGiraffe();
    try {
      await registerUsername(credentials);
      const user = await signIn(credentials.username, credentials.password);
      showStatus();
      await playWelcome();
      if (revision === signoutRevision) openWorkspace(user, { focus: true });
    } catch (error) {
      showStatus(signupError(error), true);
    } finally {
      setBusy(false);
    }
  },
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !auth || !loginForm.reportValidity()) return;
  const withEmail = emailLogin;
  const revision = signoutRevision;
  setBusy(true);
  loginButton.textContent = 'Logging in…';
  loginStatus.classList.add('sr-only');
  showStatus('Logging in…');
  try {
    const identity = emailField.value.trim();
    const user = await signIn(identity, passwordField.value, withEmail);
    if (revision === signoutRevision) openWorkspace(user, { animate: withEmail, focus: true });
    showStatus();
  } catch (error) {
    showStatus(loginError(error, withEmail), true);
  } finally {
    loginButton.textContent = 'Log in';
    loginStatus.classList.remove('sr-only');
    passwordField.value = '';
    showPassword(false);
    setBusy(false);
  }
});

connectLegacy.addEventListener('click', async () => {
  if (busy || !auth || !loginForm.reportValidity()) return;
  const revision = signoutRevision;
  const password = passwordField.value;
  setBusy(true);
  showStatus('Connecting your earlier account…');
  try {
    const legacy = await verifyLegacyAccount(emailField.value, password);
    const { username, username_color: color, signup_age_tier: tier } = legacy.user_metadata;
    try {
      await registerUsername({ username, password, color, tier });
    } catch (error) {
      if (error.code !== 'username_taken') throw error;
    }
    const user = await signIn(username, password);
    if (revision !== signoutRevision) return;
    openWorkspace(user, { destination: 'profile', focus: true });
    await importArchive(cloud, 'supabase:' + user.id, 'device:' + legacy.id);
    if (currentUser?.id !== user.id) return;
    await workspace.refreshArtwork();
    showStatus('Your earlier work is now in this account.');
  } catch (error) {
    if (revision !== signoutRevision) return;
    const message = currentUser ? 'Your account is connected. Open Profile settings to retry the artwork transfer.'
      : error.code === 'invalid_credentials' ? 'Check your earlier username and password. If the online username belongs to another account, create a new username and import your work from Profile settings.'
      : signupError(error);
    showStatus(message, true);
  } finally {
    passwordField.value = '';
    setBusy(false);
  }
});

signoutButton.addEventListener('click', async () => {
  if (busy || !currentUser) return;
  setBusy(true);
  showStatus('Signing out…');
  try {
    const { error } = await auth.signOut({ scope: 'local' });
    if (error) throw error;
    if (workspace.isOpen()) showLogin(true);
    showStatus();
  } catch {
    showStatus('We couldn’t confirm sign-out. Please try again.', true);
  } finally {
    setBusy(false);
  }
});

async function restoreSession() {
  setBusy(true);
  const revision = signoutRevision;
  const callbackUrl = new URL(window.location.href);
  const isAuthCallback = Boolean(auth) && (callbackUrl.searchParams.has('code') || callbackUrl.searchParams.has('error_code'));
  let emailSessionFailed = false;
  showStatus('Checking your session…');
  if (isAuthCallback) startSignupLoading();
  try {
    if (auth) {
      try {
        const { data, error } = await auth.getSession();
        if (error) throw error;
        if (data.session) {
          const user = await verifiedUser(auth);
          if (revision === signoutRevision) {
            stopSignupLoading();
            openWorkspace(user, { animate: isAuthCallback, provider: 'supabase' });
            showStatus();
            return;
          }
        }
      } catch {
        emailSessionFailed = true;
      }
    }
    if (isAuthCallback) {
      showLogin(true, true);
      showStatus('Log in with your email and password after confirming your address.');
    } else {
      showStatus(emailSessionFailed ? 'We couldn’t restore your session. Please log in again.' : !auth ? 'Online accounts are unavailable right now.' : '', emailSessionFailed);
    }
  } catch {
    showStatus('We couldn’t restore your session. Please log in again.', true);
  } finally {
    if (isAuthCallback) {
      stopSignupLoading();
      for (const key of ['code', 'error', 'error_code', 'error_description']) {
        callbackUrl.searchParams.delete(key);
      }
      window.history.replaceState(null, '', callbackUrl);
    }
    setBusy(false);
  }
}

passwordToggle.addEventListener('click', () => showPassword(passwordField.type === 'password'));
loginOpen.addEventListener('click', () => {
  showLogin(true);
  showStatus();
});
entranceHome.addEventListener('click', restartEntrance);
loginBack.addEventListener('click', restartEntrance);
loginModeToggle.addEventListener('click', () => {
  setLoginMode(!emailLogin);
  showStatus(emailLogin && !auth ? 'Email sign-in is unavailable right now.' : '');
  if (!emailField.disabled) emailField.focus();
});
loginApple.addEventListener('click', () => showStatus('Apple sign-in is coming soon.'));
loginGoogle.addEventListener('click', () => showStatus('Google sign-in is coming soon.'));
signupLoading.addEventListener('cancel', event => {
  if (welcomePlaying) event.preventDefault();
});
exploreAsGuest.addEventListener('click', () => {
  if (busy) return;
  openWorkspace(null, { destination: 'explore' });
  showStatus();
});

if (!window.isSecureContext) {
  showStatus('Open the app on localhost or HTTPS to sign in.', true);
} else {
  if (auth) {
    auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && currentUser && session?.user.id !== currentUser.id)) {
        signoutRevision++;
        if (currentUser) showLogin(true);
      }
    });
  }
  void hasLegacyAccounts().then(found => {
    legacyAvailable = found;
    connectLegacy.hidden = !found || emailLogin;
    if (found && currentUser) transfer.show();
  }).catch(() => {});
  void restoreSession();
}
