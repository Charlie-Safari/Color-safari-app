import { createClient } from '@supabase/supabase-js';
import { loadingSound } from './gary-music.js';
import { hasLegacyAccounts, verifyLegacyAccount } from './device-accounts.js';
import { createCloudArtwork } from './cloud-artwork.js';
import { usernameEmail } from './username-identity.js';
import { createLegacyTransfer, importArchive } from './legacy-transfer.js';
import { createExitCodeControls } from './exit-code-controls.js';
import { connectExitActions } from './exit-actions.js';
import { createAccountSettings } from './account-settings.js';
import { createSignup } from './signup.js';
import { createWorkspace } from './workspace.js';
import { setupAppearance } from './appearance.js';
import { setupAppUpdate } from './app-update.js';
import { collections, findOwnedPage } from './coloring-pages.js';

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
const accountPanel = $('account-panel');
const guestSave = $('guest-save-dialog');
const guestOptions = $('guest-save-options');
const emailField = $('email');
const passwordField = $('password');
const passwordToggle = $('show-password');
const loginButton = $('login-button');
const exploreAsGuest = $('explore-as-guest');
const signoutButton = $('signout');
const loginStatus = $('auth-status');
const workspaceStatus = $('workspace-status');
const gerry = $('signup-loading');
setupAppearance();
loadingSound.bind($('loading-sound-setting'), $('loading-sound-state'));
loadingSound.start('entrance');
const loadingDuration = 5000;
const initialLoading = new Promise(resolve => window.setTimeout(resolve, loadingDuration));
const config = __SUPABASE_CONFIG__;
const client = config && window.isSecureContext ? createClient(config.url, config.publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, flowType: 'pkce', detectSessionInUrl: true },
}) : null;
const auth = client?.auth;
const cloud = client && createCloudArtwork(client);
const workspace = createWorkspace({
  cloud,
  guessExpressRequest: client && ((action, args, signal) => client.rpc('safari_guess_express', {
    p_action: action, p_args: args,
  }).abortSignal(signal)),
  onLogin: () => showLogin(true),
  onStartPage: restartEntrance,
  onGuestSave: promptGuestSave,
});
setupAppUpdate({ prepareUpdate: workspace.prepareUpdate });
const transfer = createLegacyTransfer({ cloud, getOwner: () => currentUser && 'supabase:' + currentUser.id, onImported: workspace.refreshArtwork });
const connectLegacy = $('connect-legacy');

let busy = false;
let signoutRevision = 0;
let emailLogin = false;
let currentUser;
const exitControls = createExitCodeControls({
  getUser: () => currentUser,
  async request(userId, action, code) {
    if (!client || currentUser?.id !== userId) throw new Error('Session changed');
    const { data, error } = await client.rpc('safari_exit_code', {
      p_owner: userId, p_action: action, p_code: code ?? null,
    });
    if (error || currentUser?.id !== userId) throw new Error('Exit code unavailable');
    return data;
  },
});
connectExitActions(exitControls);
let legacyAvailable = false;
let pendingGuestSave;
let recoveryUserId;
const account = createAccountSettings({
  auth, getUser: () => currentUser,
  onSignedOut(message, useEmail) {
    showLogin(true, useEmail);
    showStatus(message);
  },
});
$('forgot-password').addEventListener('click', () => account.forgot(emailLogin));

function promptGuestSave(save) {
  pendingGuestSave = save;
  if (!auth) {
    $('guest-save-note').textContent = 'Online saving is unavailable right now. Keep this tab open to keep your coloring.';
    $('guest-save-login').hidden = $('guest-save-signup').hidden = true;
  }
  guestSave.showModal();
}

// Keep the studio and its editable layers in memory while using the same
// account forms as the entrance. Canceling returns to the original dialog.
function showGuestAccount(createAccount) {
  guestOptions.hidden = true;
  guestSave.append(accountPanel);
  if (createAccount) signup.start();
  else showLogin(true);
}

function closeGuestSave() {
  guestSave.close();
  pendingGuestSave = undefined;
  entrance.append(accountPanel);
  guestOptions.hidden = false;
  signup.reset();
  loginForm.reset();
  showPassword(false);
  loginStatus.textContent = '';
}

$('guest-save-login').addEventListener('click', () => showGuestAccount(false));
$('guest-save-signup').addEventListener('click', () => showGuestAccount(true));
$('guest-save-cancel').addEventListener('click', closeGuestSave);
guestSave.addEventListener('cancel', event => {
  event.preventDefault();
  if (!busy) closeGuestSave();
});

function finishLaunch() {
  // Workspace includes the intro, artist links and guest coloring links.
  if (!workspace.isOpen()) entrance.hidden = false;
  loadingSound.stop('entrance');
  gerry.close();
}

async function withAccountLoader(operation) {
  gerry.showModal();
  loadingSound.start('entrance');
  try {
    const [result] = await Promise.all([
      operation(),
      new Promise(resolve => window.setTimeout(resolve, loadingDuration)),
    ]);
    return result;
  } finally {
    loadingSound.stop('entrance');
    gerry.close();
  }
}

function syncLoginFields() {
  const unavailable = busy || !auth;
  for (const control of [emailField, passwordField, passwordToggle, loginButton, $('forgot-password')]) {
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
  const inWorkspace = workspace.isOpen() && !guestSave.open;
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
  exitControls.reset();
  account.close();
  transfer.reset();
  workspace.close();
  signup.reset();
  loginForm.reset();
  showPassword(false);
  entrance.hidden = false;
  landing.hidden = false;
  loginView.hidden = true;
  if (focus) $('get-started').focus();
}

function restartEntrance() {
  if (busy) return;
  if (guestSave.open) return closeGuestSave();
  showLanding(true);
  showStatus();
}

function showLogin(focus = false, useEmail = false) {
  currentUser = undefined;
  exitControls.reset();
  account.close();
  transfer.reset();
  if (!guestSave.open) {
    workspace.close();
    entrance.hidden = false;
  }
  signup.reset();
  landing.hidden = true;
  loginView.hidden = false;
  setLoginMode(useEmail);
  if (focus) loginView.querySelector('h1').focus();
}

function openWorkspace(user, options = {}) {
  transfer.reset();
  currentUser = user;
  exitControls.setUser();
  account.setUser(user);
  agreementPreview?.setAccount();
  loginForm.reset();
  showPassword(false);
  signup.reset();
  entrance.hidden = true;
  if (user && guestSave.open) {
    const save = pendingGuestSave;
    closeGuestSave();
    workspace.signInGuest(user, 'supabase');
    save();
  } else {
    workspace.open(user, { ...options, provider: user ? 'supabase' : undefined });
  }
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

// Only the local development server includes this stylesheet and review module.
let agreementPreview;
const previewPath = typeof __LOCAL_AGREEMENT_REVIEW__ === 'string' ? __LOCAL_AGREEMENT_REVIEW__ : null;
if (previewPath && document.querySelector('link[data-agreement-review]')) {
  try {
    const { installPreview } = await import(previewPath);
    agreementPreview = installPreview({ getUser: () => currentUser });
  } catch {
    console.warn('Local agreement review is unavailable.');
  }
}

const signup = createSignup({
  agreementPreview,
  onOpen() {
    landing.hidden = true;
    loginView.hidden = true;
    loginForm.reset();
    showPassword(false);
    showStatus();
  },
  onBack(fromLanding) {
    if (fromLanding) restartEntrance();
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
    try {
      const user = await withAccountLoader(async () => {
        await registerUsername(credentials);
        const artist = await signIn(credentials.username, credentials.password);
        showStatus();
        return artist;
      });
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
    const user = await withAccountLoader(() => signIn(identity, passwordField.value, withEmail));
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

function openInitialWorkspace(user, animate = false) {
  const linkedPage = findOwnedPage(new URLSearchParams(location.search).get('color'));
  if (linkedPage) {
    openWorkspace(user, { linkedPage, destination: collections[linkedPage.bookId].exploreOnly ? 'explore' : 'draw' });
  } else if (user) {
    openWorkspace(user, { animate });
  }
}

async function restoreSession() {
  setBusy(true);
  const revision = signoutRevision;
  const callbackUrl = new URL(window.location.href);
  const isAuthCallback = Boolean(auth) && (callbackUrl.searchParams.has('code') || callbackUrl.searchParams.has('error_code'));
  let emailSessionFailed = false;
  showStatus('Checking your session…');
  try {
    if (auth) {
      try {
        const { data, error } = await auth.getSession();
        if (error) throw error;
        if (data.session) {
          const user = await verifiedUser(auth);
          if (revision === signoutRevision) {
            const recovering = recoveryUserId === user.id;
            openInitialWorkspace(user, isAuthCallback && !recovering);
            if (recovering) {
              recoveryUserId = undefined;
              account.finishRecovery();
            }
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
      showStatus('If your email link expired or opened in another browser, request a fresh link here. Otherwise, log in with your email and password.');
    } else {
      openInitialWorkspace(null);
      showStatus(emailSessionFailed ? 'We couldn’t restore your session. Please log in again.' : !auth ? 'Online accounts are unavailable right now.' : '', emailSessionFailed);
    }
  } catch {
    showStatus('We couldn’t restore your session. Please log in again.', true);
  } finally {
    await initialLoading;
    finishLaunch();
    setBusy(false);
    if (isAuthCallback) {
      for (const key of ['code', 'error', 'error_code', 'error_description']) {
        callbackUrl.searchParams.delete(key);
      }
      window.history.replaceState(null, '', callbackUrl);
    }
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
gerry.addEventListener('cancel', event => event.preventDefault());
exploreAsGuest.addEventListener('click', () => {
  if (busy) return;
  openWorkspace(null, { destination: 'explore' });
  showStatus();
});

if (!window.isSecureContext) {
  openInitialWorkspace(null);
  showStatus('Open the app on localhost or HTTPS to sign in.', true);
  void initialLoading.then(finishLaunch);
} else {
  if (auth) {
    auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session?.user) {
        // The PKCE callback may arrive just before or just after session restoration.
        if (currentUser?.id === session.user.id) account.finishRecovery();
        else recoveryUserId = session.user.id;
      }
      if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && currentUser && session?.user.id !== currentUser.id)) {
        recoveryUserId = undefined;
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
