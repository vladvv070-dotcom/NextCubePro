/* ============================================================
   Next Cube Pro -- economy mode for weak phones
   No blur behind the windows, no endless animations, simpler effects:
   css/economy.css and "Economy.on" in the effects.
   Switched on by itself on a weak phone; the choice of the person,
   made in the settings, is kept for this device only.
   ============================================================ */

const Economy = (() => {
    const STORE = 'economyMode';
    // iPhones do not tell their memory, and none of them is weak in this sense
    const memory = navigator.deviceMemory, touch = matchMedia('(pointer: coarse)').matches;
    const weak = touch && !!memory && (memory <= 2 || (memory <= 4 && navigator.hardwareConcurrency <= 4));
    let on = AppStorage.getJSON(STORE) ?? weak;

    const apply = () => document.documentElement.classList.toggle('economy', on);
    apply();

    window.addEventListener('timer-ready', () => {
        const toggle = DOM('economyToggle');
        const render = () => {
            toggle.classList.toggle('active', on);
            toggle.setAttribute('aria-checked', on);
        };
        toggle.addEventListener('click', () => {
            on = !on;
            AppStorage.setJSON(STORE, on);
            apply();
            render();
            window.dispatchEvent(new Event('resize')); // the effects measure their pictures again
        });
        render();
    });

    return { get on() { return on; } };
})();
