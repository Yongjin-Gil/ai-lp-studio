'use strict';
// Which version a #/review/{id} visit opens (01 4단계 '뒤로 갔을 때').
// Leaving the review screen may commit the edit buffer as a new version. Only a browser Back to that very
// history entry should land on the new version; any other visit (a take's ‘이 초안으로 돌아가 고치기’, the
// version list, a typed address) opens exactly the version it names. So the redirect is keyed by the history
// entry (history.state.reviewKey), never by the version id.
const ReviewNav = (() => {
  function create({prefix = 'rv'} = {}) {
    const moved = new Map(); // entryKey → {from, to}
    let n = 0;
    return {
      newKey: () => `${prefix}-${Date.now().toString(36)}-${n++}`,
      // The review shown in history entry `entryKey` (version `fromId`) was left and committed as `toId`.
      left(entryKey, fromId, toId) {
        if (entryKey && toId && toId !== fromId) moved.set(entryKey, {from: fromId, to: toId});
      },
      // Version to open for a visit to #/review/{revisionId} in history entry `entryKey` (null for a new entry).
      // Uses the mark once. `exists(id)` guards against a version that is gone.
      target(entryKey, revisionId, exists = () => true) {
        const m = entryKey ? moved.get(entryKey) : null;
        if (!m || m.from !== revisionId) return revisionId;
        moved.delete(entryKey);
        return exists(m.to) ? m.to : revisionId;
      },
      size: () => moved.size,
    };
  }
  return {create};
})();
if (typeof module !== 'undefined') module.exports = ReviewNav;
