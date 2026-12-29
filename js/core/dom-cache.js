/* ============================================================
   Next Cube Pro -- DOM lookup cache
   Only used for elements looked up by id in more than one place
   in the scripts (~40 ids, ~120 call sites out of 296 total). The
   many one-off getElementById calls are left as-is -- caching
   those would add indirection with zero benefit.

   Safety: if a cached node is ever removed from the document
   (isConnected === false), the next call transparently re-queries
   instead of returning a stale reference.
   ============================================================ */

const DOM = (() => {
    const cache = new Map();
    return function dom(id) {
        let el = cache.get(id);
        // "Not found" is never remembered: some elements (the reward message)
        // are created by a script later, and a second copy would appear.
        if (!el || !el.isConnected) {
            el = document.getElementById(id);
            cache.set(id, el);
        }
        return el;
    };
})();

// For every piece of user-written text (session names, phrases, nicknames,
// imported scrambles) that goes into innerHTML.
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// A picture from icons.css, for markup built in scripts.
function uiIcon(name) {
    return `<span class="ui-icon icon-${name}" aria-hidden="true"></span>`;
}

window.DOM = DOM;
window.uiIcon = uiIcon;
window.escapeHtml = escapeHtml;