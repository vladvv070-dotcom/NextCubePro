/* ============================================================
   Next Cube Pro -- shop: the "Skins" tab (the digits and the 3D cube) and the liquid metal workshop
   (continues ProgressionSystem)
   ============================================================ */
extendClass(ProgressionSystem, class {
    _skins() { return window.TIMER_SKIN_CATALOG.skins; }
    _skin(id) { return [...this._skins(), ...CubeSkins.list].find(skin => skin.id === id) || null; }
    _formatCoins(value) { return value.toLocaleString(this._lang() === 'ru' ? 'ru-RU' : 'en-US'); }
    _coinIcon() { return this._assetIcon('coins', 'inline-economy-icon'); }

    // ── What the timer wears ──

    _equippedSkin() {
        const id = this.state.equippedSkin;
        if (!id || !this.state.ownedSkins?.[id]) return null;
        if (id === 'legendary-metal-fx' && !this._metalSlot()) return null;
        return this._skin(id);
    }

    // What the 3D cube wears
    cubeSkin() {
        const id = this.state.equippedCubeSkin;
        return this.state.ownedSkins?.[id] ? CubeSkins.list.find(skin => skin.id === id) || null : null;
    }

    _skinOptions(skin) {
        if (skin?.id === 'custom-gradient') return { gradient: this._gradientCss() };
        if (skin?.id === 'legendary-metal-fx') return { metal: this._metalSlot()?.config || this._defaultMetalConfig() };
        return {};
    }

    _applyTimerSkin() {
        const skin = this._equippedSkin();
        TimerSkin.apply(DOM('timerDisplay'), skin, this._skinOptions(skin));
        LiveCube.wear(this.cubeSkin());
    }

    equipSkin(id) {
        const skin = this._skin(id);
        if (!skin || skin.multiPurchase || !this.state.ownedSkins?.[id]) return false;
        if (skin.kind === 'cube') {
            this.state.equippedCubeSkin = id;
            this.state.cubeSkinUpdatedAt = Date.now();
        } else {
            this.state.equippedSkin = id;
            this.state.skinUpdatedAt = Date.now();
        }
        this._save();
        this._toast(this._metalLabel(`Скин «${skin.name.ru}» используется`, `“${skin.name.en}” is now in use`), 'success');
        return true;
    }

    unequipSkin() {
        if (!this.state.equippedSkin) return false;
        this.state.equippedSkin = null;
        this.state.skinUpdatedAt = Date.now();
        this._save();
        this.renderLegendaryMetalSlots();
        this._toast(this._metalLabel('Скин снят', 'Skin taken off'), 'success');
        return true;
    }

    unequipCubeSkin() {
        if (!this.state.equippedCubeSkin) return;
        this.state.equippedCubeSkin = null;
        this.state.cubeSkinUpdatedAt = Date.now();
        this._save();
        this._toast(this._metalLabel('Скин снят', 'Skin taken off'), 'success');
    }

    // ── My gradient ──

    _normalizedGradient() {
        const value = this.state.skinGradient || {}, defaults = this._defaultState().skinGradient.colors;
        const colors = defaults.map((color, index) => /^#[\da-f]{6}$/i.test(value.colors?.[index] || '') ? value.colors[index] : color);
        return { colors, direction: Math.max(0, Math.min(360, Number(value.direction) || 0)) };
    }

    _gradientCss() {
        const { colors, direction } = this._normalizedGradient();
        return `linear-gradient(${direction}deg, ${colors.join(', ')})`;
    }

    _saveGradientFromControls() {
        const host = DOM('shopSkinsTiers');
        if (!host || !this.state.ownedSkins?.['custom-gradient']) return;
        const slider = host.querySelector('[data-gradient-direction]');
        this.state.skinGradient = {
            colors: [...host.querySelectorAll('[data-gradient-color]')].map(input => input.value),
            direction: Number(slider.value),
            updatedAt: Date.now()
        };
        this._persist(); // without redrawing: the control is still under the finger
        this._applyTimerSkin();
        this.settingsManager._fillSlider(slider);
        host.querySelector('[data-gradient-angle]').textContent = `${slider.value}°`;
        DOM('shop-section-skins').querySelectorAll('.skin-digits[data-skin="custom-gradient"]')
            .forEach(digits => digits.style.setProperty('--skin-gradient', this._gradientCss()));
    }

    // ── Buying ──

    requestSkinPurchase(id) {
        const skin = this._skin(id);
        if (!skin || (!skin.multiPurchase && this.state.ownedSkins?.[id])) return;
        if (this.coins < skin.price) { this._toast(this._metalLabel('Недостаточно монет', 'Not enough coins')); return; }
        const ru = this._lang() === 'ru', price = this._formatCoins(skin.price), icon = DOM('shopConfirmIcon');
        this.pendingSkinPurchase = id;
        this.pendingTitlePurchase = this.pendingPurchaseType = null;
        this.pendingMetalSave = false;
        this._confirmPreview(SkinPreview.markup(skin, this._previewOptions(skin)));
        DOM('shopConfirmTitle').textContent = ru ? 'Подтвердить покупку' : 'Confirm purchase';
        DOM('shopConfirmText').textContent = skin.multiPurchase
            ? (ru ? `Купить ячейку для своего металла за ${price} монет? Дальше ты выберешь пресет и настроишь эффект.` : `Buy a slot for your own metal for ${price} coins? You will choose a preset and tune the effect next.`)
            : (ru ? `Купить скин «${skin.name.ru}» за ${price} монет?` : `Buy the “${skin.name.en}” skin for ${price} coins?`);
        DOM('shopConfirmCancel').textContent = ru ? 'Отмена' : 'Cancel';
        DOM('shopConfirmBuy').textContent = ru ? 'Купить' : 'Buy';
        DOM('shopConfirmOverlay').classList.add('visible');
        SkinPreview.start(icon);
    }

    _confirmPreview(markup) {
        const icon = DOM('shopConfirmIcon');
        icon.classList.remove('title-preview-mode');
        icon.classList.add('skin-preview-mode', 'skin-stage');
        icon.innerHTML = markup;
    }

    purchaseSkin(id) {
        const skin = this._skin(id);
        if (!skin) return false;
        if (skin.multiPurchase) return this.purchaseLegendaryMetalSlot(skin);
        if (this.state.ownedSkins?.[id]) return false;
        if (this.coins < skin.price) { this._toast(this._metalLabel('Недостаточно монет', 'Not enough coins')); return false; }
        const now = Date.now();
        this.state.rewardLedger[`skinPurchase:${id}`] ||= { amount: -skin.price, at: now, kind: 'skinPurchase', skinId: id };
        this.state.ownedSkins = { ...this.state.ownedSkins, [id]: now };
        this.state.events.shopPurchase = now;
        this._save();
        this.scheduleEvaluation('shopPurchase');
        this._toast(this._metalLabel(`Скин «${skin.name.ru}» куплен. Нажми «Использовать», чтобы надеть.`, `“${skin.name.en}” purchased. Choose Use to put it on.`), 'success');
        return true;
    }

    // ── The tab ──

    _previewOptions(skin) {
        if (skin.id === 'custom-gradient') return { gradient: this._gradientCss() };
        if (skin.id === 'legendary-metal-fx') return { metal: this._defaultMetalConfig() };
        return {};
    }

    renderSkinsCatalog(ru = this._lang() === 'ru') {
        const host = DOM('shopSkinsTiers');
        if (!host) return;
        // Previews are written with the font of the timer
        document.documentElement.style.setProperty('--timer-skin-font-family', getComputedStyle(DOM('timerDisplay')).fontFamily);
        const cube = this.skinKind === 'cube', list = cube ? CubeSkins.list : this._skins();
        DOM('shopSkinsTitle').textContent = cube ? (ru ? 'Скины 3D-куба' : '3D Cube Skins') : ru ? 'Скины таймера' : 'Timer Skins';
        for (const tab of DOM('shopSkinsKinds').children) tab.classList.toggle('active', (tab.dataset.skinKind === 'cube') === cube);
        DOM('shopCubeNote').classList.toggle('hidden', !cube);
        const equipped = cube ? this.cubeSkin() : this._equippedSkin(), owned = this.state.ownedSkins || {};
        const mine = list.filter(skin => owned[skin.id]).length;
        if (!mine) this.skinFilter = 'all';
        const filter = this.skinFilter || 'all';

        const now = cube ? CubeSkins.markup(equipped, true) : equipped
            ? `${SkinPreview.markup(equipped, this._skinOptions(equipped))}`
            : '<span class="skin-demo"><span class="skin-digits">12.34</span></span>';
        const name = !equipped ? (cube ? (ru ? 'Обычный кубик' : 'Ordinary cube') : ru ? 'Обычные цифры' : 'Ordinary digits')
            : equipped.multiPurchase ? this._metalName(this._metalSlot().config.presetName) : this._text(equipped.name);
        this._draw(DOM('shopSkinsCurrent'), `<div class="skin-stage">${now}</div>
            <div class="skin-now-copy"><span>${cube ? (ru ? 'Сейчас на кубике' : 'On the cube now') : ru ? 'Сейчас на таймере' : 'On the timer now'}</span><strong>${escapeHtml(name)}</strong>
            ${equipped ? `<button class="skin-btn quiet" type="button" data-unequip-skin="${equipped.kind || ''}">${ru ? 'Снять скин' : 'Take off'}</button>` : `<small>${ru ? 'Выбери скин ниже' : 'Choose a skin below'}</small>`}</div>`);
        this._draw(DOM('shopSkinsFilter'), [['all', ru ? 'Все' : 'All', list.length], ['mine', ru ? 'Мои' : 'Mine', mine]]
            .map(([id, label, count]) => `<button type="button" class="skin-chip${filter === id ? ' active' : ''}" data-skin-filter="${id}" ${count ? '' : 'disabled'}>${label}<small>${count}</small></button>`).join(''));

        const tiers = window.TIMER_SKIN_CATALOG.tiers.map(tier => {
            const items = list.filter(skin => skin.tier === tier.id && (filter === 'all' || owned[skin.id])).sort((a, b) => a.price - b.price);
            if (!items.length) return '';
            return `<section class="skin-tier" data-skin-tier="${tier.id}"><h4 class="skin-tier-title">${this._text(tier.name)}</h4>
                <div class="skin-grid">${items.map(skin => this._skinCard(skin, equipped, ru)).join('')}</div></section>`;
        }).join('');
        this._draw(host, tiers);
        CubeSkins.start(); // the window was closed, and the cubes stood still
        const slider = host.querySelector('[data-gradient-direction]');
        if (slider) this.settingsManager._fillSlider(slider);
    }

    // Redraws only what has really changed, so that animations and scrolling go on
    _draw(host, markup) {
        if (host._markup === markup) return;
        host._markup = markup;
        host.innerHTML = markup;
        SkinPreview.start(host);
    }

    _priceButton(price, attribute, ru, label = ru ? 'Купить' : 'Buy') {
        const missing = price - this.coins;
        return missing > 0
            ? `<button class="skin-btn" type="button" disabled>${ru ? 'Не хватает' : 'Need'} ${this._formatCoins(missing)} ${this._coinIcon()}${ru ? '' : ' more'}</button>`
            : `<button class="skin-btn buy" type="button" ${attribute}>${label}</button>`;
    }

    _skinCard(skin, equipped, ru) {
        const { id } = skin, owned = !!this.state.ownedSkins?.[id], active = equipped?.id === id;
        const price = `<span class="skin-price">${this._formatCoins(skin.price)} ${this._coinIcon()}</span>`;
        if (skin.multiPurchase) return this._metalCard(skin, active, price, ru);
        const worn = skin.kind === 'cube' ? (ru ? 'На кубике' : 'On the cube') : ru ? 'На таймере' : 'On the timer';
        const status = active ? `<span class="skin-status active">${uiIcon('check-circle')}${worn}</span>`
            : owned ? `<span class="skin-status">${ru ? 'Куплен' : 'Owned'}</span>` : price;
        const button = active ? `<button class="skin-btn quiet" type="button" data-unequip-skin="${skin.kind || ''}">${ru ? 'Снять' : 'Take off'}</button>`
            : owned ? `<button class="skin-btn" type="button" data-use-skin="${id}">${ru ? 'Использовать' : 'Use'}</button>`
                : this._priceButton(skin.price, `data-buy-skin="${id}"`, ru);
        const editor = id === 'custom-gradient' && owned ? this._gradientEditor(ru) : '';
        return `<article class="skin-card${active ? ' is-active' : ''}${editor ? ' is-wide' : ''}"><div class="skin-stage">${SkinPreview.markup(skin, this._previewOptions(skin))}</div>
            <div class="skin-copy"><h5>${this._text(skin.name)}</h5><p>${this._text(skin.description)}</p></div>${editor}
            <div class="skin-foot">${status}${button}</div></article>`;
    }

    _gradientEditor(ru) {
        const { colors, direction } = this._normalizedGradient();
        return `<div class="skin-gradient-editor">${colors.map((color, index) => `<label><span>${ru ? 'Цвет' : 'Color'} ${index + 1}</span><input type="color" data-gradient-color value="${color}"></label>`).join('')}
            <label class="skin-gradient-direction"><span>${ru ? 'Направление' : 'Direction'}<output data-gradient-angle>${direction}°</output></span><input class="slider" type="range" min="0" max="360" step="1" data-gradient-direction value="${direction}"></label></div>`;
    }

    _metalCard(skin, active, price, ru) {
        const count = (this.state.legendaryMetalSlots || []).length;
        const samples = ['Liquid Chrome', 'Pure Gold', 'Vapor Wave', 'Ice Cold'].map(name =>
            `<div class="skin-stage">${SkinPreview.markup(skin, { metal: this._metalPresetConfig(name) })}</div>`).join('');
        return `<article class="skin-card is-metal${active ? ' is-active' : ''}"><div class="skin-metal-samples">${samples}</div>
            <div class="skin-copy"><h5>${this._text(skin.name)}</h5><p>${this._text(skin.description)}</p></div>
            <div class="skin-foot">${active ? `<span class="skin-status active">${uiIcon('check-circle')}${ru ? 'На таймере' : 'On the timer'}</span>` : price}
            <span class="skin-foot-buttons">${count ? `<button class="skin-btn" type="button" data-open-metal-library>${ru ? 'Мои металлы' : 'My metals'} · ${count}</button>` : ''}
            ${this._priceButton(skin.price, `data-buy-skin="${skin.id}"`, ru, count ? (ru ? `Ещё одна · ${this._formatCoins(skin.price)}` : `One more · ${this._formatCoins(skin.price)}`) : undefined)}</span></div></article>`;
    }

    // ── Liquid metal: configurations and slots ──

    _metalPresets() { return window.LEGENDARY_METAL_PRESETS || []; }
    _metalSlot(id = this.state.equippedMetalSlotId) { return (this.state.legendaryMetalSlots || []).find(slot => slot.id === id) || null; }
    _metalLabel(ru, en) { return this._lang() === 'ru' ? ru : en; }
    _metalName(name) { return this._metalLabel(window.LEGENDARY_METAL_NAMES_RU?.[name] || name, name); }

    _metalPresetConfig(name) {
        const preset = this._metalPresets().find(item => item.name === name) || this._metalPresets()[0];
        return { presetName: preset.name, colors: [...preset.colors], ...preset.physics, hue: 0, speed: 0.5, lightMode: false };
    }

    _defaultMetalConfig() { return this._metalPresetConfig('Liquid Chrome'); }

    purchaseLegendaryMetalSlot(skin = this._skin('legendary-metal-fx')) {
        if (!skin || this.coins < skin.price) { this._toast(this._metalLabel('Недостаточно монет', 'Not enough coins')); return false; }
        const now = Date.now(), slotId = `metal-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        this.state.rewardLedger[`skinPurchase:${skin.id}:${slotId}`] = { amount: -skin.price, at: now, kind: 'skinPurchase', skinId: skin.id, slotId };
        this.state.legendaryMetalSlots = [...(this.state.legendaryMetalSlots || []), { id: slotId, config: this._defaultMetalConfig(), configured: false, createdAt: now, updatedAt: now }];
        this.state.ownedSkins = { ...this.state.ownedSkins, [skin.id]: this.state.ownedSkins?.[skin.id] || now };
        this.state.events.shopPurchase = now;
        this._save();
        this.scheduleEvaluation('shopPurchase');
        this.openLegendaryMetal();
        this.configureLegendaryMetalSlot(slotId);
        return true;
    }

    equipLegendaryMetalSlot(id) {
        const slot = this._metalSlot(id);
        if (!slot || slot.configured === false) return false;
        const now = Date.now();
        this.state.equippedMetalSlotId = id;
        this.state.equippedSkin = 'legendary-metal-fx';
        this.state.ownedSkins = { ...this.state.ownedSkins, 'legendary-metal-fx': this.state.ownedSkins?.['legendary-metal-fx'] || now };
        this.state.metalFxUpdatedAt = this.state.skinUpdatedAt = now;
        this._save();
        this.renderLegendaryMetalSlots();
        this._toast(this._metalLabel(`«${this._metalName(slot.config.presetName)}» на таймере`, `“${slot.config.presetName}” is on the timer`), 'success');
        return true;
    }

    // ── The workshop window ──

    openLegendaryMetal() {
        const ru = this._lang() === 'ru', set = (id, text) => { DOM(id).textContent = text; };
        set('metalFxLibraryCopy', ru ? 'Каждая ячейка хранит один металл. Настроить её можно один раз, а надевать и снимать сколько угодно.' : 'Each slot keeps one metal. It can be set up once, then put on and taken off as often as you like.');
        set('metalFxPresetsTitle', ru ? 'Металлы' : 'Metals');
        set('metalFxTuneTitle', ru ? 'Настройка' : 'Tuning');
        set('metalFxScaleLabel', ru ? 'Плотность узора' : 'Pattern density');
        set('metalFxComplexityLabel', ru ? 'Изгибы' : 'Bends');
        set('metalFxContrastLabel', ru ? 'Резкость бликов' : 'Highlight sharpness');
        set('metalFxHueLabel', ru ? 'Сдвиг цвета' : 'Color shift');
        set('metalFxSpeedLabel', ru ? 'Скорость потока' : 'Flow speed');
        set('metalFxMode', ru ? 'Мягкие тени' : 'Soft shadows');
        set('metalFxReset', ru ? 'Сбросить' : 'Reset');
        set('metalFxRandom', ru ? 'Случайно' : 'Random');
        this._leaveMetalEditor();
        clearTimeout(this.metalFxCleanup);
        this._showMetalLibrary();
        DOM('metalFxOverlay').classList.add('visible');
    }

    _showMetalLibrary() {
        this._clearMetalEditor();
        DOM('metalFxTitle').textContent = this._metalLabel('Мастерская металла', 'Metal Workshop');
        DOM('metalFxLibraryPanel').classList.remove('hidden');
        DOM('metalFxEditorPanel').classList.add('hidden');
        DOM('metalFxBack').classList.add('hidden');
        this.renderLegendaryMetalSlots();
    }

    // What was chosen in an unfinished slot is kept until it is saved for good
    _leaveMetalEditor() {
        const slot = this._metalSlot(this.metalFxEditingSlotId);
        if (slot && slot.configured === false && this.metalFxDraft && JSON.stringify(slot.config) !== JSON.stringify(this.metalFxDraft)) {
            slot.config = this.metalFxDraft;
            slot.updatedAt = Date.now();
            this._persist();
        }
        this.metalFxEditingSlotId = this.metalFxDraft = null;
    }

    _clearMetalEditor() {
        LegendaryMetalFx.detach(DOM('metalFxPreviewText'));
        this._draw(DOM('metalFxPresets'), '');
    }

    backToMetalLibrary() {
        this._leaveMetalEditor();
        this._showMetalLibrary();
    }

    closeLegendaryMetal() {
        this._leaveMetalEditor();
        DOM('metalFxOverlay').classList.remove('visible');
        clearTimeout(this.metalFxCleanup);
        this.metalFxCleanup = setTimeout(() => { // once the window has faded out
            this._clearMetalEditor();
            this._draw(DOM('metalFxSlots'), '');
        }, 400);
    }

    renderLegendaryMetalSlots() {
        const host = DOM('metalFxSlots');
        if (!host || DOM('metalFxLibraryPanel').classList.contains('hidden')) return;
        const ru = this._lang() === 'ru', skin = this._skin('legendary-metal-fx');
        const wearing = this._equippedSkin()?.id === skin.id ? this.state.equippedMetalSlotId : null;
        const slots = (this.state.legendaryMetalSlots || []).map((slot, index) => {
            const config = slot.config || this._defaultMetalConfig(), id = escapeHtml(slot.id), ready = slot.configured !== false, active = wearing === slot.id;
            const button = !ready ? `<button class="skin-btn buy" type="button" data-configure-metal-slot="${id}">${ru ? 'Настроить' : 'Set up'}</button>`
                : active ? `<button class="skin-btn quiet" type="button" data-unequip-skin>${ru ? 'Снять' : 'Take off'}</button>`
                    : `<button class="skin-btn" type="button" data-equip-metal-slot="${id}">${ru ? 'Использовать' : 'Use'}</button>`;
            const state = !ready ? (ru ? 'Не настроена' : 'Not set up') : active ? (ru ? 'На таймере' : 'On the timer') : `${ru ? 'Ячейка' : 'Slot'} ${index + 1}`;
            return `<article class="skin-card${active ? ' is-active' : ''}"><div class="skin-stage">${SkinPreview.markup(skin, { metal: config })}</div>
                <div class="skin-copy"><h5>${escapeHtml(this._metalName(config.presetName))}</h5></div>
                <div class="skin-foot"><span class="skin-status${active ? ' active' : ''}">${active ? uiIcon('check-circle') : ''}${state}</span>${button}</div></article>`;
        }).join('');
        this._draw(host, `${slots}<article class="skin-card metal-new-slot"><span class="metal-new-slot-plus" aria-hidden="true">+</span><h5>${ru ? 'Новая ячейка' : 'New slot'}</h5>
            <span class="skin-price">${this._formatCoins(skin.price)} ${this._coinIcon()}</span>${this._priceButton(skin.price, 'data-buy-metal-slot', ru)}</article>`);
    }

    configureLegendaryMetalSlot(id) {
        const slot = this._metalSlot(id);
        if (!slot || slot.configured !== false) return;
        this.metalFxEditingSlotId = id;
        this.metalFxDraft = { ...this._defaultMetalConfig(), ...JSON.parse(JSON.stringify(slot.config || {})) };
        const ru = this._lang() === 'ru', skin = this._skin('legendary-metal-fx');
        this._draw(DOM('metalFxSlots'), '');
        DOM('metalFxLibraryPanel').classList.add('hidden');
        DOM('metalFxEditorPanel').classList.remove('hidden');
        DOM('metalFxBack').classList.remove('hidden');
        DOM('metalFxEditorPanel').scrollTop = 0;
        DOM('metalFxSave').textContent = ru ? 'Сохранить металл' : 'Save the metal';
        DOM('metalFxSaveNote').textContent = ru ? 'После сохранения эту ячейку уже нельзя изменить.' : 'After saving, this slot can no longer be changed.';
        this._draw(DOM('metalFxPresets'), this._metalPresets().map(preset => `<button class="metal-preset" type="button" data-metal-preset="${escapeHtml(preset.name)}">
            <span class="skin-stage">${SkinPreview.markup(skin, { metal: this._metalPresetConfig(preset.name) })}</span><span class="metal-preset-name">${escapeHtml(this._metalName(preset.name))}</span></button>`).join(''));
        LegendaryMetalFx.attach(DOM('metalFxPreviewText'), this.metalFxDraft, { smooth: true });
        this._syncMetalFxControls();
        DOM('metalFxPresets').querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    // The sliders move evenly for the eye: density and bends grow faster and faster
    _metalSliders() {
        const percent = value => `${Math.round(value)}%`;
        return {
            metalFxScale: { key: 'scale', from: value => Math.log(value / 0.5) / Math.log(200) * 100, to: position => 0.5 * 200 ** (position / 100), show: (value, position) => percent(position) },
            metalFxComplexity: { key: 'complexity', from: value => Math.sqrt(value / 25) * 100, to: position => 25 * (position / 100) ** 2, show: (value, position) => percent(position) },
            metalFxContrast: { key: 'contrast', from: value => (value - 0.2) / 3.8 * 100, to: position => 0.2 + 3.8 * position / 100, show: (value, position) => percent(position) },
            metalFxHue: { key: 'hue', from: value => value / (Math.PI * 2) * 100, to: position => Math.PI * 2 * position / 100, show: value => `${Math.round(value * 180 / Math.PI)}°` },
            metalFxSpeed: { key: 'speed', from: value => value / 2 * 100, to: position => 2 * position / 100, show: value => percent(value * 200) }
        };
    }

    _syncMetalFxControls() {
        const draft = this.metalFxDraft, name = this._metalName(draft.presetName);
        for (const [id, slider] of Object.entries(this._metalSliders())) {
            const input = DOM(id);
            input.value = slider.from(draft[slider.key]);
            DOM(`${id}Value`).textContent = slider.show(draft[slider.key], Number(input.value));
            this.settingsManager._fillSlider(input);
        }
        DOM('metalFxTitle').textContent = name;
        DOM('metalFxMode').classList.toggle('active', !!draft.lightMode);
        DOM('metalFxMode').setAttribute('aria-pressed', String(!!draft.lightMode));
        DOM('metalFxPresets').querySelectorAll('[data-metal-preset]').forEach(button => button.classList.toggle('active', button.dataset.metalPreset === draft.presetName));
        DOM('metalFxPreviewText').style.setProperty('--skin-gradient', LegendaryMetalFx.gradient(draft));
        LegendaryMetalFx.update(DOM('metalFxPreviewText'), draft);
    }

    _changeMetalDraft(changes) {
        if (!this.metalFxDraft) return;
        this.metalFxDraft = { ...this.metalFxDraft, ...changes };
        this._syncMetalFxControls();
    }

    _randomMetal() {
        const presets = this._metalPresets().filter(preset => preset.name !== this.metalFxDraft?.presetName);
        const preset = presets[Math.floor(Math.random() * presets.length)];
        this._changeMetalDraft({ ...this._metalPresetConfig(preset.name), hue: Math.random() < 0.5 ? 0 : Math.random() * Math.PI * 2 });
        DOM('metalFxPresets').querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }

    requestMetalSave() {
        if (!this.metalFxDraft) return;
        this.pendingSkinPurchase = this.pendingTitlePurchase = this.pendingPurchaseType = null;
        this.pendingMetalSave = true;
        this._confirmPreview(SkinPreview.markup(this._skin('legendary-metal-fx'), { metal: this.metalFxDraft }));
        DOM('shopConfirmTitle').textContent = this._metalLabel('Сохранить металл?', 'Save the metal?');
        DOM('shopConfirmText').textContent = this._metalLabel('Изменить эту ячейку потом будет нельзя.', 'This slot cannot be changed later.');
        DOM('shopConfirmCancel').textContent = this._metalLabel('Ещё настрою', 'Keep tuning');
        DOM('shopConfirmBuy').textContent = this._metalLabel('Сохранить', 'Save');
        DOM('shopConfirmOverlay').classList.add('visible');
        SkinPreview.start(DOM('shopConfirmIcon'));
    }

    saveLegendaryMetalConfiguration() {
        const slot = this._metalSlot(this.metalFxEditingSlotId);
        if (!slot || slot.configured !== false || !this.metalFxDraft) return false;
        const now = Date.now();
        slot.config = this.metalFxDraft;
        slot.configured = true;
        slot.updatedAt = this.state.metalFxUpdatedAt = now;
        this._save();
        this.backToMetalLibrary();
        this._toast(this._metalLabel('Металл сохранён. Нажми «Использовать», чтобы надеть.', 'Metal saved. Choose Use to put it on.'), 'success');
        return true;
    }

    _bindSkinsShop() {
        const section = DOM('shop-section-skins'), workshop = DOM('metalFxOverlay');
        section.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            const { buySkin, useSkin, skinFilter } = button.dataset;
            if (buySkin) this.requestSkinPurchase(buySkin);
            else if (useSkin) this.equipSkin(useSkin);
            else if (skinFilter) { this.skinFilter = skinFilter; this.renderSkinsCatalog(); }
            else if ('unequipSkin' in button.dataset) { if (button.dataset.unequipSkin === 'cube') this.unequipCubeSkin(); else this.unequipSkin(); }
            else if ('openMetalLibrary' in button.dataset) this.openLegendaryMetal();
        });
        DOM('shopSkinsKinds').addEventListener('click', event => {
            const kind = event.target.closest('[data-skin-kind]')?.dataset.skinKind;
            if (!kind || kind === this.skinKind) return;
            this.skinKind = kind;
            this.skinFilter = 'all';
            this.renderSkinsCatalog();
        });
        section.addEventListener('input', event => {
            if (event.target.matches('[data-gradient-color], [data-gradient-direction]')) this._saveGradientFromControls();
        });
        section.addEventListener('pointermove', event => {
            const digits = event.target.closest('.skin-stage')?.querySelector('[data-skin="holographic-foil"]');
            if (digits) TimerSkin.shine(digits, event);
        }, { passive: true });

        workshop.addEventListener('click', event => {
            if (event.target === workshop) { this.closeLegendaryMetal(); return; }
            const button = event.target.closest('button');
            if (!button) return;
            const { equipMetalSlot, configureMetalSlot, metalPreset } = button.dataset;
            if (equipMetalSlot) this.equipLegendaryMetalSlot(equipMetalSlot);
            else if (configureMetalSlot) this.configureLegendaryMetalSlot(configureMetalSlot);
            else if (metalPreset) this._changeMetalDraft(this._metalPresetConfig(metalPreset));
            else if ('unequipSkin' in button.dataset) this.unequipSkin();
            else if ('buyMetalSlot' in button.dataset) this.requestSkinPurchase('legendary-metal-fx');
        });
        DOM('metalFxClose').addEventListener('click', () => this.closeLegendaryMetal());
        DOM('metalFxBack').addEventListener('click', () => this.backToMetalLibrary());
        DOM('metalFxSave').addEventListener('click', () => this.requestMetalSave());
        DOM('metalFxRandom').addEventListener('click', () => this._randomMetal());
        DOM('metalFxReset').addEventListener('click', () => this._changeMetalDraft(this._metalPresetConfig(this.metalFxDraft?.presetName)));
        DOM('metalFxMode').addEventListener('click', () => this._changeMetalDraft({ lightMode: !this.metalFxDraft?.lightMode }));
        DOM('metalFxSettings').addEventListener('input', event => {
            const slider = this._metalSliders()[event.target.id];
            if (slider) this._changeMetalDraft({ [slider.key]: slider.to(Number(event.target.value)) });
        });
    }
});
