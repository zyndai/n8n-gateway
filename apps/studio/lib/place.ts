// Your place on a page (docs/STUDIO_UX_PLAN.md, step 3a): the network panel toggle, the draft in each chat and the scroll
// position in each chat are kept in sessionStorage for this tab. Every read and write is guarded: without storage the page
// simply starts fresh.
const PREFIX = 'studio.place.';

export function readPlace(key: string): string | null {
  try {
    return window.sessionStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

/** Saves a value; an empty or null one forgets it. */
export function writePlace(key: string, value: string | null): void {
  try {
    if (value === null || value === '') window.sessionStorage.removeItem(PREFIX + key);
    else window.sessionStorage.setItem(PREFIX + key, value);
  } catch {
    /* nothing kept */
  }
}

export const placeKeys = {
  network: 'chat.network',
  netView: 'chat.netView',
  history: 'chat.history',
  draft: (assistantId: string, chatId = 'default') => `chat.draft.${assistantId}.${chatId}`,
  scroll: (assistantId: string, chatId = 'default') => `chat.scroll.${assistantId}.${chatId}`,
};
