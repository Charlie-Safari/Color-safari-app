import { createClient } from '@supabase/supabase-js';
import { createSignup } from './signup.js';
import { createWorkspace } from './workspace.js';

const $ = id => document.getElementById(id);
const loginForm = $('login-form');
const loginView = $('login-view');
const entrance = $('entrance-view');
const emailField = $('email');
const passwordField = $('password');
const passwordToggle = $('show-password');
const loginButton = $('login-button');
const signoutButton = $('signout');
const loginStatus = $('auth-status');
const workspaceStatus = $('workspace-status');
const signupLoading = $('signup-loading');
const signupLoadingArt = $('signup-loading-art');
const workspace = createWorkspace(() => showLogin(true));
const config = __SUPABASE_CONFIG__;

let busy = false;
let signoutRevision = 0;
let signup;
let signupLoadingTimer;

function startSignupLoading() {
  signupLoadingTimer = window.setTimeout(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    signupLoadingArt.src = reducedMotion ? 'assets/giraffe-disco.png' : 'assets/giraffe-disco.gif';
    signupLoading.showModal();
  }, 250);
}

function stopSignupLoading() {
  window.clearTimeout(signupLoadingTimer);
  if (signupLoading.open) signupLoading.close();
}

function setBusy(value) {
  busy = value;
  for (const control of [emailField, passwordField, passwordToggle, loginButton, signoutButton]) {
    control.disabled = value;
  }
  loginForm.setAttribute('aria-busy', String(value));
  signup?.setBusy(value);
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

function showLogin(focus = false) {
  workspace.close();
  signup?.reset();
  entrance.hidden = false;
  loginView.hidden = false;
  document.title = 'Log in · Color Safari';
  if (focus) loginView.querySelector('h1').focus();
}

function showHome(user, options) {
  loginForm.reset();
  showPassword(false);
  signup?.reset();
  entrance.hidden = true;
  workspace.open(user, options);
}

function loginError(error) {
  switch (error.code) {
    case 'invalid_credentials': return 'Check your email and password and try again.';
    case 'email_not_confirmed': return 'Confirm your email address before logging in.';
    case 'over_request_rate_limit': return 'Too many attempts. Wait a moment and try again.';
    default: return 'We couldn’t log you in right now. Try again in a moment.';
  }
}

function signupError(error) {
  switch (error.code) {
    case 'signup_disabled': return 'Account registration is unavailable right now.';
    case 'weak_password': return 'Choose a stronger password and try again.';
    case 'email_address_invalid': return 'Check your email address and try again.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many attempts. Wait a moment and try again.';
    default: return 'We couldn’t start your signup. Try again in a moment.';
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
      if (workspace.isSignedIn()) showLogin(true);
    }
  });

  signup = createSignup({
    onOpen() {
      loginView.hidden = true;
      loginForm.reset();
      showPassword(false);
      document.title = 'Create an account · Color Safari';
      showStatus();
    },
    onBack() {
      showLogin(true);
      showStatus();
    },
    onContinueAsGuest() {
      showHome(null);
      showStatus();
    },
    async onSubmit(credentials) {
      if (busy) return;
      setBusy(true);
      const revision = signoutRevision;
      showStatus('Creating your account…');
      startSignupLoading();
      try {
        const { data, error } = await auth.signUp(credentials);
        if (error) throw error;
        const user = data.session ? await verifiedUser(auth) : null;
        stopSignupLoading();
        if (revision === signoutRevision) {
          showHome(user, { animate: Boolean(user), awaitingConfirmation: !user });
        }
        showStatus();
      } catch (error) {
        showStatus(signupError(error), true);
      } finally {
        stopSignupLoading();
        setBusy(false);
      }
    },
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
      if (revision === signoutRevision) showHome(user, { animate: true });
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
      if (workspace.isOpen()) showLogin(true);
      showStatus();
    } catch {
      showStatus(workspace.isOpen()
        ? 'We couldn’t sign you out. Try again.'
        : 'Signed out in this browser. Supabase couldn’t confirm session revocation.', true);
    } finally {
      setBusy(false);
    }
  });

  setBusy(true);
  const revision = signoutRevision;
  const callbackUrl = new URL(window.location.href);
  const isAuthCallback = callbackUrl.searchParams.has('code') || callbackUrl.searchParams.has('error_code');
  showStatus('Checking your session…');
  if (isAuthCallback) startSignupLoading();
  try {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    if (data.session) {
      const user = await verifiedUser(auth);
      if (isAuthCallback) stopSignupLoading();
      if (revision === signoutRevision) showHome(user, { animate: isAuthCallback });
    }
    showStatus(isAuthCallback && !data.session
      ? 'Log in with your email and password after confirming your address.'
      : '');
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
    auth: { persistSession: true, autoRefreshToken: true, flowType: 'pkce', detectSessionInUrl: true },
  }).auth;
  void connectAuth(auth);
} else {
  showStatus('Sign-in is unavailable because Supabase hasn’t been configured.', true);
}
