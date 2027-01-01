/* ============================================================
   Next Cube Pro -- pages with an address of their own
   The timer, the algorithms and Bluetooth have an address each, in two
   languages. tools/stamp.js makes a file for every address, so a search
   engine and a person with a link get a whole page.
   Inside the site the address changes without loading the page again:
   a reload would disconnect a smart cube, browsers allow no other way.
   The other language is always a real page of its own.
   ============================================================ */

const SitePages = (() => {
    const pages = JSON.parse(DOM('sitePages').textContent); // section -> { address, other, title, description }
    const ownAddress = location.protocol !== 'file:';       // a file on the disk can not change it
    let current = document.documentElement.dataset.section;

    const addressOf = section => new URL(pages[section].address || './', document.baseURI).href;
    const otherOf = section => new URL(pages[section].other, document.baseURI).href;
    const pageOf = section => DOM({ algs: 'algsPage', bluetooth: 'bluetoothPage' }[section]);
    const sectionHere = () => Object.keys(pages).find(section => new URL(addressOf(section)).pathname === location.pathname.replace(/index\.html$/, ''));

    // The long text of a page comes from its own file, so that no address repeats another one
    async function fillText(section) {
        const place = document.querySelector(`[data-page-text="${section}"]`);
        if (place.childElementCount) return;
        try {
            const response = await fetch(addressOf(section));
            if (!response.ok) throw new Error(response.status);
            const page = new DOMParser().parseFromString(await response.text(), 'text/html');
            const text = page.querySelector(`[data-page-text="${section}"]`);
            if (!place.childElementCount) place.append(...text.childNodes);
            window.dispatchEvent(new CustomEvent('pagetext', { detail: { section } }));
        } catch (error) {
            console.warn(`The text of the page did not load: ${error.message}`); // the page works without it
        }
    }

    function show(section) {
        const from = current;
        current = section;
        document.documentElement.dataset.section = section;
        for (const name of Object.keys(pages)) pageOf(name)?.classList.toggle('visible', name === section);
        document.title = pages[section].title;
        document.querySelector('link[rel="canonical"]').href = pages[section].canonical;
        document.querySelector('meta[name="description"]').content = pages[section].description;
        for (const link of document.querySelectorAll('[data-language]')) link.href = otherOf(section);
        if (from !== section) {
            document.activeElement?.blur?.(); // the space bar belongs to the page that is seen
            if (section !== 'home') fillText(section);
        }
        pageOf(section)?.focus({ preventScroll: true }); // the arrows and the space bar scroll it
        window.dispatchEvent(new CustomEvent('pagechange', { detail: { section, from } }));
    }

    function go(section) {
        if (section === current) return;
        if (ownAddress) history.pushState({ section, from: current }, '', addressOf(section));
        const page = pageOf(section);
        if (page) page.scrollTop = 0;
        show(section);
    }

    const cameFrom = () => history.state?.from || 'home';

    // One step of the browser. It is made a moment later, and a second press in between would lead out of the site
    let stepping = 0;
    function stepBack() {
        if (stepping) return;
        stepping = setTimeout(() => { stepping = 0; }, 400);
        history.back();
    }

    // To the place from which this page was opened, as it was left
    function back() {
        if (ownAddress && history.state?.from) stepBack();
        else go('home');
    }

    async function changeLanguage() {
        if (SmartDevices.connected() && !await AppWindows.confirm(tr('languageDrop'), { text: tr('languageDropText'), okText: tr('continueAnyway') })) return;
        settingsManager.chooseOtherLanguage();
        // In the place of this page: "Back" leads to the page before it
        location.replace(otherOf(current));
    }

    window.addEventListener('popstate', () => {
        clearTimeout(stepping);
        stepping = 0;
        const section = sectionHere();
        if (!section) return;
        // A solve is running: the button "Back" must not take the timer away
        if (timer.isRunning && section !== current) {
            history.pushState({ section: current }, '', addressOf(current));
            return;
        }
        // The windows belong to the page that is left
        if (section !== current) for (let i = 0; i < 8 && !AppWindows.top()?.matches('.site-page') && AppWindows.isOpen(); i++) AppWindows.close(AppWindows.top());
        show(section);
    });

    document.addEventListener('click', event => {
        const link = event.target.closest('a[data-go], a[data-language]');
        if (!link) return;
        // A new tab or window: the browser opens it itself
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (link.matches('[data-language]')) return changeLanguage();
        const around = AppWindows.top();
        if (around && !around.matches('.site-page')) AppWindows.close(around);
        if (link.dataset.go === cameFrom() && history.state?.from) back();
        else go(link.dataset.go);
    });

    window.addEventListener('timer-ready', () => show(current));

    return { current: () => current, go, back, stepBack, cameFrom, fillText, changeLanguage };
})();
