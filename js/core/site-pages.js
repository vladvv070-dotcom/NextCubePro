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
    const tabs = DOM('siteTabs'), menuButton = DOM('siteMenuBtn');

    const addressOf = section => new URL(pages[section].address || './', document.baseURI).href;
    const otherOf = section => new URL(pages[section].other, document.baseURI).href;
    const pageOf = section => section === 'home' ? null : DOM(`${section}Page`);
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
            if (!place.childElementCount) place.replaceChildren(...text.childNodes);
            window.dispatchEvent(new CustomEvent('pagetext', { detail: { section } }));
        } catch (error) {
            console.warn(`The text of the page did not load: ${error.message}`);
            // Two pages work without it, the others are nothing but the text
            if (['about', 'privacy'].includes(section)) place.textContent = tr('laterFailed');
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
        for (const link of tabs.querySelectorAll('[data-go]')) {
            if (link.dataset.go === section) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
        if (from !== section) {
            document.activeElement?.blur?.(); // the space bar belongs to the page that is seen
            if (section !== 'home') fillText(section);
        }
        pageOf(section)?.focus({ preventScroll: true }); // the arrows and the space bar scroll it
        placeTabs();
        window.dispatchEvent(new CustomEvent('pagechange', { detail: { section, from } }));
    }

    function go(section) {
        if (section === current) return toBeginning();
        if (timer.isRunning) return; // a solve is not interrupted
        if (ownAddress) history.pushState({ section, from: current }, '', addressOf(section));
        const page = pageOf(section);
        if (page) page.scrollTop = 0;
        show(section);
    }

    // A press on the section that is open already
    function toBeginning() {
        document.activeElement?.blur?.();
        const page = pageOf(current);
        if (!page) return;
        // Deeper in the trainer: its first step, and "Back" leads to where the person was
        if (ownAddress && history.state?.steps) {
            history.pushState({ section: current, from: 'home' }, '', addressOf(current));
            show(current);
        }
        page.scrollTop = 0;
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

    // ── The header: tabs of the sections, in the middle if nothing is in the way ──

    const PHONE = matchMedia('(max-width: 700px), (max-width: 1000px) and (max-height: 500px)');
    const NEIGHBOURS = {
        home: '.title-badge, #streakButton, .control-window, #authBtn, .left-column, .right-column',
        page: '.site-page.visible .site-top-logo, .site-page.visible .site-top-side'
    };

    // All, without the pictures, closer together, or one button with a menu: what fits between the neighbours
    function placeTabs() {
        const root = document.documentElement, gap = 12;
        for (const look of PHONE.matches ? [] : ['full', 'short', 'tight']) {
            root.dataset.tabs = look;
            const width = tabs.offsetWidth, row = tabs.getBoundingClientRect();
            let from = 0, to = root.clientWidth;
            for (const element of document.querySelectorAll(NEIGHBOURS[current === 'home' ? 'home' : 'page'])) {
                const box = element.getBoundingClientRect();
                if (!box.width || box.top >= row.bottom || box.bottom <= row.top) continue;
                if (box.left + box.right < root.clientWidth) from = Math.max(from, box.right);
                else to = Math.min(to, box.left);
            }
            if (to - from < width + 2 * gap) continue;
            tabs.style.left = `${Math.round(Math.max(from + gap, Math.min((root.clientWidth - width) / 2, to - gap - width)))}px`;
            return;
        }
        root.dataset.tabs = 'menu';
    }

    menuButton.addEventListener('click', () => {
        const item = (section, label, icon, note) => ({ label, icon, note, active: section === current, run: () => go(section) });
        AppWindows.openMenu(menuButton, [
            item('home', tr('menuTimer'), 'timer'),
            item('algs', tr('menuAlgs'), 'puzzle-piece'),
            item('bluetooth', 'Bluetooth', 'bluetooth', tr('btBeta')),
            item('about', tr('menuProject'), 'info'),
            {
                separator: true, label: tr('sidebarLanguage'), icon: 'globe',
                choice: [['ru', 'Русский'], ['en', 'English']].map(([lang, title]) => ({
                    label: lang.toUpperCase(), lang, title, active: lang === getLang(), run: () => { if (lang !== getLang()) changeLanguage(); }
                }))
            }
        ], { className: 'site-menu' });
    });

    // The neighbours change with the layout, the font and the name of the player
    const watcher = new ResizeObserver(placeTabs);
    for (const element of [document.body, tabs, ...document.querySelectorAll('.title-badge, #streakButton, .control-window, #authBtn, .site-top-side')]) watcher.observe(element);
    window.addEventListener('resize', placeTabs);
    new MutationObserver(placeTabs).observe(document.body, { attributes: true, attributeFilter: ['data-layout'] });

    // The text of a page is fetched when the mouse comes to its tab, a moment before the press
    for (const link of tabs.querySelectorAll('[data-go]')) link.addEventListener('pointerenter', () => { if (link.dataset.go !== 'home') fillText(link.dataset.go); });

    document.addEventListener('click', event => {
        if (event.target.closest('[data-open-help]')) DOM('fireMenuAbout').click();
    });

    window.addEventListener('timer-ready', () => show(current));

    return { current: () => current, go, back, stepBack, cameFrom, fillText, changeLanguage };
})();
