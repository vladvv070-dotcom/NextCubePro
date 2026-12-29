/* ============================================================
   Next Cube Pro -- start of the application
   ============================================================ */

function initPrivacyPolicyUI(settingsManager) {
    const button = document.getElementById('privacyPolicyBtn');
    const overlay = document.getElementById('privacyPolicyOverlay');
    const closeButton = document.getElementById('privacyPolicyCloseBtn');
    const title = document.getElementById('privacyPolicyTitle');
    const meta = document.getElementById('privacyPolicyMeta');
    const content = document.getElementById('privacyPolicyContent');
    if (!button || !overlay || !closeButton || !content || !window.NextCubeProPrivacyPolicy) return;

    const render = () => {
        const copy = window.NextCubeProPrivacyPolicy.get(settingsManager.settings.language);
        title.textContent = copy.title;
        meta.textContent = copy.meta;
        content.innerHTML = copy.html;
        closeButton.textContent = (translations[settingsManager.settings.language] || translations.en).close;
    };
    const open = () => {
        render();
        overlay.classList.add('visible');
        overlay.setAttribute('aria-hidden', 'false');
        closeButton.focus();
    };
    const close = () => {
        overlay.classList.remove('visible');
        overlay.setAttribute('aria-hidden', 'true');
    };

    button.addEventListener('click', open);
    document.getElementById('fireMenuPrivacy')?.addEventListener('click', open);
    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
        if (event.target === overlay) close();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && overlay.classList.contains('visible')) close();
    });
    window.addEventListener('languagechange', render);
    render();
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    const commentary = new CommentarySystem();
    const settingsManager = new SettingsManager();
    // CubeTimer reads the selected language during its constructor.
    window.settingsManager = settingsManager;
    const timer = new CubeTimer();
    timer._watchOtherTabs();
    const hotkeyManager = new HotkeyManager();

    // Make globally accessible
    window.commentary = commentary;
    window.timer = timer;
    window.sessionsManager = timer; // Alias for solve history
    window.hotkeyManager = hotkeyManager;
    initPrivacyPolicyUI(settingsManager);
    const progression = new ProgressionSystem(timer, settingsManager);
    window.progression = progression;
    progression.init();
    window.dispatchEvent(new Event('timer-ready'));

    // Init subsession UI (context menu, modal handlers)
    timer.initSubsessionUI();
    // Init export image UI
    timer.initExportImageUI();
});

// ===================== Fire Menu dropdown toggle =====================
(function() {
    const btn = document.getElementById('fireMenuBtn');
    const dropdown = DOM('fireMenuDropdown');
    if (!btn || !dropdown) return;
    const show = visible => {
        dropdown.classList.toggle('visible', visible);
        btn.setAttribute('aria-expanded', visible);
    };
    btn.addEventListener('click', () => show(!dropdown.classList.contains('visible')));
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target) && !btn.contains(e.target)) show(false);
    });
    // Close the dropdown whenever any item inside it is clicked
    dropdown.querySelectorAll('.fire-menu-item').forEach(item => {
        item.addEventListener('click', () => show(false));
    });
})();
