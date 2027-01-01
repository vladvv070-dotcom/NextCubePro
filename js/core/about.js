/* ============================================================
   Next Cube Pro -- the window "About the timer" and the offer of
   the other language
   ============================================================ */

window.addEventListener('timer-ready', () => {
    DOM('fireMenuAbout').addEventListener('click', () => {
        SitePages.fillText('home');
        DOM('aboutOverlay').classList.add('visible');
        DOM('aboutOverlay').firstElementChild.scrollTop = 0;
    });

    // A new visitor whose browser speaks the other language
    const browser = /^ru\b/i.test(navigator.language || '') ? 'ru' : 'en';
    if (settingsManager.settings.language === browser || settingsManager.hasChosenLanguage() || AppStorage.getRaw('languageOffer')) return;
    const bar = document.createElement('div');
    bar.className = 'undo-bar autosave-bar language-bar';
    bar.lang = browser;
    const [text, open, close] = browser === 'ru'
        ? ['Есть русская версия', 'Открыть', 'Закрыть'] : ['This site speaks English too', 'English', 'Close'];
    bar.innerHTML = `<span>${text}</span><button type="button" data-open>${open}</button><button type="button" data-close aria-label="${close}">×</button>`;
    bar.querySelector('[data-open]').addEventListener('click', SitePages.changeLanguage);
    bar.querySelector('[data-close]').addEventListener('click', () => {
        AppStorage.setRaw('languageOffer', '1');
        bar.remove();
    });
    document.body.append(bar);
    void bar.offsetWidth;
    bar.classList.add('visible');
});
