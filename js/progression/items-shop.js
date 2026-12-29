/* ============================================================
   Next Cube Pro -- the "Items" tab of the shop
   (part of ProgressionSystem)

   Every card has a small scene that shows what the item does.
   ============================================================ */
(function () {
    const ITEMS = [
        {
            id: 'freezes', price: 1000,
            name: { ru: 'Заморозка ударного режима', en: 'Streak Freeze' },
            text: {
                ru: 'Сработает сама, если ты пропустишь один день: ударный режим не прервётся. Замороженный день станет синим и не войдёт в идеальную неделю.',
                en: 'Works by itself when you miss one day, so your streak goes on. The frozen day turns blue and does not count for a perfect week.'
            },
            bought: { ru: 'Заморозка куплена', en: 'Streak Freeze purchased' }
        },
        {
            id: 'dnfInsurance', price: 600,
            name: { ru: 'Страховка от DNF', en: 'DNF Insurance' },
            text: {
                ru: 'Позволяет один раз исправить DNF или +2. Тратится сразу, как только ты снимешь штраф.',
                en: 'Lets you correct one DNF or +2. It is spent as soon as you remove the penalty.'
            },
            bought: { ru: 'Страховка DNF куплена', en: 'DNF Insurance purchased' }
        },
        {
            id: 'coinBoosters', price: 800,
            name: { ru: 'Удвоитель монет', en: 'Coin Doubler' },
            text: {
                ru: 'После включения 24 часа удваивает монеты за достижения и задачи дня.',
                en: 'Once turned on, doubles the coins for achievements and daily tasks for 24 hours.'
            },
            bought: { ru: 'Удвоитель монет куплен', en: 'Coin Doubler purchased' }
        }
    ];

    extendClass(ProgressionSystem, class {
        _item(id) { return ITEMS.find(item => item.id === id); }

        _itemScene(id) {
            const picture = this._assetIcon(id, 'item-picture');
            const day = '<i>' + uiIcon('fire') + '</i>';
            const scenes = {
                freezes: `<span class="item-days">${day}${day}<i class="frozen">${this._assetIcon('freezes', '')}</i>${day}${day}</span>`,
                dnfInsurance: '<span class="item-change"><s>DNF</s><b>12.34</b></span>',
                coinBoosters: `<span class="item-change"><span>100</span><b>200 ${this._coinIcon()}</b></span>`
            };
            return `<div class="item-scene" data-item="${id}" aria-hidden="true">${picture}${scenes[id]}</div>`;
        }

        renderItemsShop(ru = this._lang() === 'ru') {
            const inventory = this.inventory, boost = this.isBoostActive();
            const total = ITEMS.reduce((sum, item) => sum + inventory[item.id], 0);
            const until = boost && new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
                .format(new Date(this.state.activeBoostUntil));
            const state = boost ? (ru ? `Удвоитель работает до ${until}` : `The doubler works until ${until}`)
                : inventory.freezes > 0 ? (ru ? 'Ударный режим под защитой' : 'Your streak is protected')
                    : (ru ? 'Без заморозки пропущенный день прервёт ударный режим' : 'Without a freeze a missed day ends your streak');
            const count = new Intl.PluralRules(ru ? 'ru' : 'en').select(total);
            const word = ru ? ({ one: 'предмет', few: 'предмета' }[count] || 'предметов') : count === 'one' ? 'item' : 'items';

            this._draw(DOM('shopItemsCurrent'), `<div class="skin-stage item-shelf">${ITEMS.map(({ id }) =>
                `<span class="${inventory[id] > 0 ? '' : 'empty'}" data-item="${id}" title="${this._text(this._item(id).name)}">${this._assetIcon(id, 'item-picture')}<b>${inventory[id]}</b></span>`).join('')}</div>
                <div class="skin-now-copy"><span>${ru ? 'В твоём рюкзаке' : 'In your backpack'}</span>
                <strong>${total > 0 ? `${total} ${word}` : ru ? 'Пока пусто' : 'Empty for now'}</strong>
                <small class="${boost || inventory.freezes > 0 ? 'item-works' : ''}">${state}</small></div>`);
            this._draw(DOM('shopItemsGrid'), ITEMS.map(item => this._itemCard(item, inventory[item.id], boost, ru)).join(''));
        }

        _itemCard({ id, price, name, text }, owned, boost, ru) {
            const active = id === 'coinBoosters' && boost;
            const use = id === 'coinBoosters' && owned > 0 && !boost
                ? `<button class="skin-btn" type="button" data-use-item="${id}">${ru ? 'Включить' : 'Turn on'}</button>` : '';
            const status = active ? `<span class="skin-status active">${uiIcon('check-circle')}${ru ? 'Работает' : 'Working'}</span>`
                : `<span class="skin-price">${this._formatCoins(price)} ${this._coinIcon()}</span>`;
            const more = active ? (ru ? `Ещё один · ${this._formatCoins(price)}` : `One more · ${this._formatCoins(price)}`)
                : owned > 0 ? (ru ? 'Купить ещё' : 'Buy more') : undefined;
            return `<article class="skin-card${active ? ' is-active' : ''}${id === 'freezes' ? ' is-wide' : ''}" data-item="${id}">
                <div class="skin-stage">${this._itemScene(id)}${owned > 0 ? `<span class="item-count">${ru ? 'Есть' : 'You have'}: ${owned}</span>` : ''}</div>
                <div class="skin-copy"><h5>${this._text(name)}</h5><p>${this._text(text)}</p></div>
                <div class="skin-foot">${status}<span class="skin-foot-buttons">${use}${this._priceButton(price, `data-buy-item="${id}"`, ru, more)}</span></div></article>`;
        }

        requestPurchase(id) {
            const item = this._item(id);
            if (!item) return;
            const ru = this._lang() === 'ru';
            this.pendingPurchaseType = id;
            this.pendingTitlePurchase = this.pendingSkinPurchase = null;
            this._confirmPreview(this._itemScene(id));
            DOM('shopConfirmTitle').textContent = ru ? 'Подтвердить покупку' : 'Confirm purchase';
            DOM('shopConfirmText').textContent = ru ? `Купить «${item.name.ru}» за ${this._formatCoins(item.price)} монет?` : `Buy “${item.name.en}” for ${this._formatCoins(item.price)} coins?`;
            DOM('shopConfirmCancel').textContent = ru ? 'Отмена' : 'Cancel';
            DOM('shopConfirmBuy').textContent = ru ? 'Купить' : 'Buy';
            DOM('shopConfirmOverlay').classList.add('visible');
        }

        purchaseItem(id) {
            const item = this._item(id);
            if (!item) return false;
            if (this.coins < item.price) { this._toast(this._lang() === 'ru' ? 'Недостаточно монет' : 'Not enough coins'); return false; }
            const now = Date.now(), ledgerId = `purchase:${id}:${now}:${Math.random().toString(36).slice(2, 7)}`;
            this.state.rewardLedger[ledgerId] = { amount: -item.price, at: now, kind: 'purchase' };
            this._grantInventory(ledgerId, id, 1);
            this.state.events.shopPurchase = now;
            this._save();
            this.scheduleEvaluation('shopPurchase');
            this._toast(this._text(item.bought), 'success', id);
            return true;
        }
    });
})();
