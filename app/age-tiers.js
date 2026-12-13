export function isChildTier(tier) {
  return tier === 'kinder' || tier === 'explorer';
}

export function isAdultTier(tier) {
  return tier === 'seeker' || tier === 'guide';
}

export function isTeenOrAdultTier(tier) {
  return tier === 'adventurer' || isAdultTier(tier);
}
