// Keep keyboard input independent of navigation; inject clock in unit tests.
export function scheduleSearchQuery(timer, value, commit, clock = globalThis) {
  cancelSearchQuery(timer, clock);
  timer.current = clock.setTimeout(() => {
    timer.current = null;
    commit(value);
  }, 300);
}

export function cancelSearchQuery(timer, clock = globalThis) {
  if (timer.current != null) clock.clearTimeout(timer.current);
  timer.current = null;
}

export function shouldRestoreSearchDraft(navigationType, owner, queryOwner) {
  return navigationType === "POP" || owner !== queryOwner;
}
