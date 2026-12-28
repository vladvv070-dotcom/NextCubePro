/* ============================================================
   Next Cube Pro -- language helpers
   Central place to read the current UI language. Settings live on
   window.settingsManager.settings (NOT on any class instance) --
   this file exists so that fact only has to be known in one place.
   Load this before any file/class that needs getLang()/isRu().
   ============================================================ */

function getLang() {
    return window.settingsManager?.settings?.language || 'en';
}

function isRu() {
    return getLang() === 'ru';
}

// Text for a translation key in the current language, with {placeholders}
// filled in: tr('solvesCount', { n: 5 }).
function tr(key, vars) {
    const all = window.translations || {};
    let text = all[getLang()]?.[key] ?? all.en?.[key] ?? key;
    if (vars) for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(value);
    return text;
}

window.tr = tr;
window.getLang = getLang;
window.isRu = isRu;
