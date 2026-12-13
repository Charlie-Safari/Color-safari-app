// Gate only ways to leave the signed-in workspace or hand off to another app.
// The device owns its Home gesture, browser chrome and task switcher.
const guardedButtons = {
  signout: 'Sign out of Color Safari.',
  'change-password': 'Change your password and sign in again.',
  'delete-account': 'Open account deletion.',
  'art-email': 'Send this artwork to an email app.',
  'art-print': 'Open the print window.',
  'trace-print': 'Open the print window.',
};

function exitsApp(link) {
  return link && (link.origin !== location.origin || (link.target === '_blank' && !link.hasAttribute('download')));
}

export function connectExitActions(controls) {
  let approvedClick;
  function intercept(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const control = event.target.closest?.('button,a[href]');
    if (!control || control === approvedClick || !controls.applies()) return;
    const link = control.matches('a[href]') ? control : null;
    const newTab = link && (event.type === 'auxclick' || event.ctrlKey || event.metaKey || event.shiftKey);
    if (link && !exitsApp(link) && !newTab) return;
    const description = link ? 'Open this link outside the coloring screen.' :
      guardedButtons[control.id] || (control.matches('.feed-share') && 'Share this artwork outside Color Safari.');
    if (!description || control.disabled) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const originalHref = link?.href;
    const needsGesture = Boolean(link || control.matches('.feed-share,#art-email,#art-print,#trace-print'));
    void controls.guard(description, () => {
      if (!control.isConnected || control.disabled || link?.href !== originalHref) return;
      if (newTab) {
        window.open(originalHref, '_blank', 'noopener,noreferrer');
        return;
      }
      // Replay exactly the approved control, preserving its existing handler and link behavior.
      approvedClick = control;
      try { control.click(); } finally { approvedClick = undefined; }
    }, { needsGesture });
  }
  document.addEventListener('click', intercept, true);
  document.addEventListener('auxclick', intercept, true);
  for (const type of ['contextmenu', 'dragstart']) {
    document.addEventListener(type, event => {
      if (controls.restrictLinkMenu() && exitsApp(event.target.closest?.('a[href]'))) event.preventDefault();
    }, true);
  }
}
