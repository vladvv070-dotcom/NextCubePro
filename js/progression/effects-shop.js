/* ============================================================
   Next Cube Pro -- the "Effects" tab of the shop
   (part of ProgressionSystem)

   One effect of every category can be used at the same time.
   ============================================================ */
extendClass(ProgressionSystem, class {
    _effectCategories() { return window.EFFECT_CATALOG.categories; }
    _effect(id) { return this._effectCategories().flatMap(category => category.effects).find(effect => effect.id === id) || null; }

    _equippedEffect(category) {
        const id = this.state.equippedEffects?.[category];
        const effect = id && this.state.ownedEffects?.[id] ? this._effect(id) : null;
        return effect?.category === category ? effect : null;
    }

    _applyEffects() {
        TimerFx.equip(Object.fromEntries(this._effectCategories().map(({ id }) => [id, this._equippedEffect(id)?.id]).filter(([, effect]) => effect)));
    }

    _setEffect(category, id) {
        this.state.equippedEffects = { ...this.state.equippedEffects, [category]: id };
        this.state.effectsUpdatedAt = Date.now();
        this._save();
    }

    equipEffect(id) {
        const effect = this._effect(id);
        if (!effect || !this.state.ownedEffects?.[id]) return false;
        this._setEffect(effect.category, id);
        this._toast(this._metalLabel(`Эффект «${effect.name.ru}» используется`, `“${effect.name.en}” is now in use`), 'success');
        return true;
    }

    unequipEffect(category) {
        if (!this.state.equippedEffects?.[category]) return false;
        this._setEffect(category, null);
        this._toast(this._metalLabel('Эффект снят', 'Effect taken off'), 'success');
        return true;
    }

    // ── Buying ──

    requestEffectPurchase(id) {
        const effect = this._effect(id);
        if (!effect || this.state.ownedEffects?.[id]) return;
        if (this.coins < effect.price) { this._toast(this._metalLabel('Недостаточно монет', 'Not enough coins')); return; }
        const ru = this._lang() === 'ru', price = this._formatCoins(effect.price);
        this.cancelPurchaseConfirmation();
        this.pendingEffectPurchase = id;
        this._confirmPreview(TimerFx.markup(id));
        DOM('shopConfirmTitle').textContent = ru ? 'Подтвердить покупку' : 'Confirm purchase';
        DOM('shopConfirmText').textContent = ru ? `Купить эффект «${effect.name.ru}» за ${price} монет?` : `Buy the “${effect.name.en}” effect for ${price} coins?`;
        DOM('shopConfirmCancel').textContent = ru ? 'Отмена' : 'Cancel';
        DOM('shopConfirmBuy').textContent = ru ? 'Купить' : 'Buy';
        DOM('shopConfirmOverlay').classList.add('visible');
        TimerFx.previews(DOM('shopConfirmIcon'));
    }

    purchaseEffect(id) {
        const effect = this._effect(id);
        if (!effect || this.state.ownedEffects?.[id]) return false;
        if (this.coins < effect.price) { this._toast(this._metalLabel('Недостаточно монет', 'Not enough coins')); return false; }
        const now = Date.now();
        this.state.rewardLedger[`effectPurchase:${id}`] ||= { amount: -effect.price, at: now, kind: 'effectPurchase', effectId: id };
        this.state.ownedEffects = { ...this.state.ownedEffects, [id]: now };
        this.state.events.shopPurchase = now;
        this._save();
        this.scheduleEvaluation('shopPurchase');
        this._toast(this._metalLabel(`Эффект «${effect.name.ru}» куплен. Нажми «Использовать», чтобы включить.`, `“${effect.name.en}” purchased. Choose Use to turn it on.`), 'success');
        return true;
    }

    // ── "Show": the shop steps aside and the real timer plays the effect ──

    tryEffect(id) {
        const effect = this._effect(id), overlay = DOM('shopOverlay');
        if (!effect || this._endTrial) return;
        const cover = document.createElement('button');
        cover.type = 'button';
        cover.className = 'fx-cover';
        cover.innerHTML = `<span><b>${this._text(effect.name)}</b>${this._metalLabel('Нажми, чтобы вернуться в магазин', 'Press to return to the shop')}</span>`;
        const swallow = event => { // the timer must not start under the cover
            event.preventDefault();
            event.stopImmediatePropagation();
            if (event.type === 'keydown' && ['Escape', ' ', 'Enter'].includes(event.key)) this._endTrial?.();
        };
        overlay.classList.add('fx-aside');
        document.body.appendChild(cover);
        for (const type of ['keydown', 'keyup']) window.addEventListener(type, swallow, true);
        this._endTrial = TimerFx.try(effect.category, id, () => {
            this._endTrial = null;
            cover.remove();
            overlay.classList.remove('fx-aside');
            // The key that closed it is still down for a moment
            setTimeout(() => { for (const type of ['keydown', 'keyup']) window.removeEventListener(type, swallow, true); }, 250);
        });
        cover.addEventListener('click', () => this._endTrial?.());
    }

    // ── The tab ──

    renderEffectsShop(ru = this._lang() === 'ru') {
        const host = DOM('shopEffectsTiers');
        if (this.shopSection !== 'effects' || !DOM('shopOverlay').classList.contains('visible')) { // nothing to paint
            if (host.innerHTML) { this._draw(host, ''); this._draw(DOM('shopEffectsCurrent'), ''); }
            return;
        }
        const categories = this._effectCategories(), category = categories.find(({ id }) => id === this.effectCategory) || categories[0];
        const equipped = this._equippedEffect(category.id), owned = this.state.ownedEffects || {}, on = TimerFx.enabled;
        const count = category.effects.filter(({ id }) => owned[id]).length;
        DOM('shopEffectsTitle').textContent = ru ? 'Эффекты' : 'Effects';
        DOM('shopEffectsSwitchLabel').textContent = ru ? 'Показывать эффекты' : 'Show effects';
        const toggle = DOM('shopEffectsSwitch');
        toggle.classList.toggle('active', on);
        toggle.setAttribute('aria-checked', on);
        toggle.setAttribute('aria-label', ru ? 'Показывать эффекты на этом устройстве' : 'Show the effects on this device');

        this._draw(DOM('shopEffectsTabs'), categories.map(({ id, icon, name }) => {
            const worn = this._equippedEffect(id);
            return `<button class="fx-tab${id === category.id ? ' active' : ''}" type="button" data-effect-category="${id}" aria-pressed="${id === category.id}">
                ${uiIcon(icon)}<b>${this._text(name)}</b><small class="${worn ? 'worn' : ''}">${worn ? this._text(worn.name) : ru ? 'не выбран' : 'not chosen'}</small></button>`;
        }).join(''));

        const shown = equipped || category.effects[8];
        this._draw(DOM('shopEffectsCurrent'), `${TimerFx.markup(shown.id)}
            <div class="skin-now-copy"><span>${this._text(category.text)}</span>
            <strong>${equipped ? this._text(equipped.name) : ru ? 'Эффект не выбран' : 'No effect chosen'}</strong>
            <small>${!on ? (ru ? 'Эффекты выключены на этом устройстве' : 'Effects are turned off on this device')
                : ru ? `Куплено ${count} из ${category.effects.length}` : `${count} of ${category.effects.length} purchased`}</small>
            ${equipped ? `<button class="skin-btn quiet" type="button" data-unequip-effect="${category.id}">${ru ? 'Снять' : 'Take off'}</button>` : ''}</div>`);

        this._draw(host, window.EFFECT_CATALOG.tiers.map(tier => `<section class="skin-tier" data-fx-tier="${tier.id}"><h4 class="skin-tier-title">${this._text(tier.name)}</h4>
            <div class="fx-grid">${category.effects.filter(effect => effect.tier === tier.id).map(effect => this._effectCard(effect, owned[effect.id], equipped === effect, ru)).join('')}</div></section>`).join(''));
        for (const place of [DOM('shopEffectsCurrent'), host]) TimerFx.previews(place);
    }

    _effectCard({ id, name, text, price }, owned, worn, ru) {
        const status = worn ? `<span class="skin-status active">${uiIcon('check-circle')}${ru ? 'Используется' : 'In use'}</span>`
            : owned ? `<span class="skin-status">${ru ? 'Куплен' : 'Purchased'}</span>` : `<span class="skin-price">${this._formatCoins(price)} ${this._coinIcon()}</span>`;
        const action = worn ? '' : owned ? `<button class="skin-btn" type="button" data-use-effect="${id}">${ru ? 'Использовать' : 'Use'}</button>`
            : this._priceButton(price, `data-buy-effect="${id}"`, ru);
        return `<article class="skin-card${worn ? ' is-active' : ''}">${TimerFx.markup(id)}
            <div class="skin-copy"><h5>${this._text(name)}</h5><p>${this._text(text)}</p></div>
            <div class="skin-foot">${status}<span class="skin-foot-buttons"><button class="skin-btn quiet" type="button" data-try-effect="${id}">${uiIcon('eye')}${ru ? 'Посмотреть' : 'Show'}</button>${action}</span></div></article>`;
    }

    _bindEffectsShop() {
        DOM('shop-section-effects').addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            const { effectCategory, buyEffect, useEffect, tryEffect, unequipEffect } = button.dataset;
            if (effectCategory) {
                this.effectCategory = effectCategory;
                this.renderEffectsShop();
                DOM('shopEffectsTabs').querySelector('.active').scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
            } else if (buyEffect) this.requestEffectPurchase(buyEffect);
            else if (useEffect) this.equipEffect(useEffect);
            else if (tryEffect) this.tryEffect(tryEffect);
            else if (unequipEffect) this.unequipEffect(unequipEffect);
            else if (button.id === 'shopEffectsSwitch') {
                TimerFx.enabled = !TimerFx.enabled;
                this.renderEffectsShop();
            }
        });
        // A closed shop paints nothing
        let open = false;
        new MutationObserver(() => {
            const now = DOM('shopOverlay').classList.contains('visible');
            if (now === open) return;
            open = now;
            this.renderEffectsShop();
        }).observe(DOM('shopOverlay'), { attributes: true, attributeFilter: ['class'] });
    }
});
