// Non-spendable activity points. The server only reports distinct milestones.
// Both our level display and the guide read this provisional scoring table.
export const pointsRules = Object.freeze({
  perLevel: 100, prestigeAt: 100, started: 10, finished: 15, post: 10,
  complete: 100, reaction: 2, follow: 5, token: 10,
});

export function artistLevel(activity) {
  if (!activity) return null;
  const rules = pointsRules;
  const get = key => {
    const value = activity[key];
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid artist progress.');
    return value;
  };
  let points = Math.floor(get('spent_quarters') * rules.token / 4);
  for (const key of ['started', 'finished', 'post', 'complete', 'reaction', 'follow']) {
    points += get(key) * rules[key];
  }
  const promotions = Math.floor(points / rules.perLevel);
  const cycle = rules.prestigeAt - 1;
  return { points, prestige: Math.floor(promotions / cycle), level: 1 + promotions % cycle,
    progress: points % rules.perLevel, needed: rules.perLevel };
}

export function appendCoverage(target, item) {
  if (item.kind === 'post' || item.bookId === 'blank-canvas' || item.bookId?.startsWith('uploaded-') || !Number.isInteger(item.coverage)) return;
  const label = document.createElement('span');
  label.className = 'saved-coverage';
  label.textContent = item.coverage + '% colored';
  target.append(' ', label);
}
