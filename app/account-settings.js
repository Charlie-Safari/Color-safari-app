const views = {
  help: { title: 'Help & contact', description: 'A few answers for your next coloring session.' },
  issue: {
    title: 'Create recovery code',
    description: 'If you forget your password, this code and your original username can get you back in. Creating a code replaces any earlier one.',
    fields: ['current'], submit: 'Create code',
  },
  change: {
    title: 'Change password',
    description: 'You’ll sign in again with the new password. This also clears any recovery code.',
    fields: ['current', 'new'], submit: 'Change password',
  },
  delete: {
    title: 'Delete your account?',
    description: 'This permanently removes your online profile, saved pictures, posts and trading cards. Download any pictures you want to keep first.',
    fields: ['current', 'confirm'], submit: 'Permanently delete account',
  },
  recover: {
    title: 'Reset password',
    description: 'Enter the code you saved from Profile settings. Without a code, you’ll need your current password. If you used an email to sign in, go back and choose Use email instead.',
    fields: ['identity', 'code', 'new'], submit: 'Reset password',
  },
  email: {
    title: 'Email a reset link',
    description: 'Use your sign-in email. Open the link in this same browser on this device.',
    fields: ['identity'], submit: 'Send reset link',
  },
  reset: {
    title: 'Choose a new password',
    description: 'Use a new password for your email login.',
    fields: ['new'], submit: 'Save new password',
  },
};
const messages = {
  invalid_code: 'Check the username and code. If you just tried to reset, wait two minutes before trying again.',
  reauthenticate: 'Check your current password. If this keeps happening, sign in again.',
  weak_password: 'Try a different, stronger password. For code resets, wait two minutes before retrying.',
  same_password: 'Choose a different password.',
  rate_limit: 'Too many attempts. Please try again later.',
  over_email_send_rate_limit: 'Please wait before requesting another email.',
};

export function createAccountSettings({ auth, getUser, onSignedOut }) {
  const get = id => document.getElementById(id);
  const dialog = get('account-dialog');
  const form = get('account-action-form');
  const submit = get('account-submit');
  const cancel = get('account-cancel');
  const feedback = get('account-feedback');
  const output = get('recovery-output');
  const identity = get('recovery-identity');
  const next = get('account-new');
  const repeat = get('account-repeat');
  let action;
  let revision = 0;
  let pending = false;

  function clear() {
    revision++;
    pending = false;
    action = undefined;
    form.reset();
    feedback.textContent = output.textContent = '';
    output.hidden = true;
    submit.disabled = cancel.disabled = false;
    form.removeAttribute('aria-busy');
  }

  function close() {
    clear();
    dialog.close();
  }

  function show(name, view = views[name]) {
    clear();
    action = name;
    get('account-title').textContent = view.title;
    get('account-description').textContent = view.description;
    get('account-tips').hidden = name !== 'help';
    for (const group of form.querySelectorAll('[data-account-field]')) {
      group.hidden = !view.fields?.includes(group.dataset.accountField);
      for (const field of group.querySelectorAll('input')) field.disabled = group.hidden;
    }
    identity.type = name === 'email' ? 'email' : 'text';
    get('recovery-label').textContent = name === 'email' ? 'Email' : 'Username';
    if (!identity.disabled) identity.value = get('email').value.trim();
    submit.textContent = view.submit ?? '';
    submit.hidden = !view.submit;
    submit.classList.toggle('account-delete', name === 'delete');
    cancel.textContent = view.submit ? 'Cancel' : 'Done';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    get('account-title').focus();
  }

  async function request(payload, attempt) {
    const headers = { 'Content-Type': 'application/json' };
    if (payload.action !== 'recover') {
      const { data, error } = await auth.getSession();
      if (error || !data.session || data.session.user.id !== getUser()?.id || attempt !== revision) {
        throw { code: 'reauthenticate' };
      }
      headers.Authorization = 'Bearer ' + data.session.access_token;
    }
    const response = await fetch('/api/account', { method: 'POST', headers, body: JSON.stringify(payload) });
    const result = await response.json();
    if (!response.ok) throw result;
    return result;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !auth || submit.hidden || !form.reportValidity()) return;
    if (!next.disabled && next.value !== repeat.value) {
      feedback.textContent = 'The new passwords don’t match.';
      repeat.focus();
      return;
    }
    const attempt = revision;
    const originalAction = action;
    const user = getUser();
    const useEmail = Boolean(user?.email && !user.email.endsWith('@accounts.colorsafari.invalid'));
    pending = true;
    submit.disabled = cancel.disabled = true;
    submit.textContent = 'Working…';
    feedback.textContent = '';
    form.setAttribute('aria-busy', 'true');
    try {
      if (action === 'email') {
        const email = identity.value.trim();
        if (email.toLowerCase().endsWith('@accounts.colorsafari.invalid')) throw { code: 'invalid_code' };
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
        if (error) throw error;
        if (attempt === revision) show('done', {
          title: 'Check your inbox',
          description: 'If this email belongs to an account, a reset link is on its way. Open it in this browser.',
        });
        return;
      }
      if (action === 'reset') {
        const { error } = await auth.updateUser({ password: next.value });
        if (error) throw error;
        if (attempt === revision) show('done', { title: 'Password saved', description: 'Use your new password next time you sign in.' });
        return;
      }
      const payload = { action };
      if (!next.disabled) payload.newPassword = next.value;
      if (action === 'recover') {
        payload.username = identity.value.trim();
        payload.recoveryCode = get('recovery-code').value;
      } else {
        payload.password = get('account-current').value;
        if (action === 'delete') payload.confirmDelete = get('account-delete-confirm').checked;
      }
      const result = await request(payload, attempt);
      if (attempt !== revision) return;
      if (action === 'issue') {
        show('done', {
          title: 'Keep this code safe',
          description: 'Copy it somewhere private with your username. This is the only time we’ll show it. Never share it. It expires after one reset or a password change.',
        });
        output.textContent = result.recoveryCode;
        output.hidden = false;
      } else if (action === 'recover') {
        get('email').value = payload.username;
        get('password').value = '';
        show('done', {
          title: 'Password reset',
          description: 'Sign in with your new password, then create a fresh recovery code in Profile settings.',
        });
      } else {
        const message = originalAction === 'delete' ? 'Your account has been deleted.' : 'Password changed. Sign in with your new password.';
        await auth.signOut({ scope: 'local' }).catch(() => {});
        if (!getUser() || getUser().id === user.id) onSignedOut(message, useEmail);
      }
    } catch (error) {
      if (attempt === revision) {
        feedback.textContent = messages[error?.code] ?? 'We couldn’t complete that request. Check your connection and try again.';
      }
    } finally {
      if (attempt === revision) {
        pending = false;
        form.removeAttribute('aria-busy');
        submit.disabled = cancel.disabled = false;
        submit.textContent = views[originalAction].submit;
      }
    }
  });

  get('change-password').addEventListener('click', () => show('change'));
  get('delete-account').addEventListener('click', () => show('delete'));
  get('account-help').addEventListener('click', () => show('help'));
  get('issue-recovery').addEventListener('click', () => show('issue'));
  cancel.addEventListener('click', close);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!pending) close();
  });
  return {
    close,
    setUser(user) {
      get('issue-recovery').hidden = !(user?.email?.endsWith('@accounts.colorsafari.invalid') &&
        user.app_metadata?.safari_username_alias === user.email);
    },
    forgot(useEmail) { show(useEmail ? 'email' : 'recover'); },
    finishRecovery() { show('reset'); },
  };
}
