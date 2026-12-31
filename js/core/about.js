/* ============================================================
   Next Cube Pro -- the window "About the timer" and the two pages
   The Russian page is "/", the English one is "/en/" (tools/stamp.js
   makes it). Both have the same code and the same saved solves.
   ============================================================ */

window.addEventListener('timer-ready', () => {
    const page = document.documentElement.dataset.page;
    const other = DOM('aboutLanguage');

    // The person chose the language, so the other page opens in it
    const goOver = () => {
        settingsManager.languageChosen = true;
        settingsManager.settings.language = other.hreflang;
        settingsManager.saveSettings();
        window.location.assign(other.href);
    };
    other.addEventListener('click', event => {
        event.preventDefault();
        goOver();
    });

    DOM('fireMenuAbout').addEventListener('click', () => {
        DOM('aboutOverlay').classList.add('visible');
        DOM('aboutOverlay').firstElementChild.scrollTop = 0;
    });

    // A new visitor whose browser speaks the other language
    const browser = /^ru\b/i.test(navigator.language || '') ? 'ru' : 'en';
    if (settingsManager.languageChosen || settingsManager.settings.language === browser || page === browser) return;
    if (AppStorage.getRaw('languageOffer')) return;
    const bar = document.createElement('div');
    bar.className = 'undo-bar autosave-bar language-bar';
    bar.lang = browser;
    const [text, open, close] = browser === 'ru'
        ? ['Есть русская версия', 'Открыть', 'Закрыть'] : ['This timer speaks English too', 'English', 'Close'];
    bar.innerHTML = `<span>${text}</span><button type="button" data-open>${open}</button><button type="button" data-close aria-label="${close}">×</button>`;
    bar.querySelector('[data-open]').addEventListener('click', goOver);
    bar.querySelector('[data-close]').addEventListener('click', () => {
        AppStorage.setRaw('languageOffer', '1');
        bar.remove();
    });
    document.body.append(bar);
    void bar.offsetWidth;
    bar.classList.add('visible');
});
