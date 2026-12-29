/* ============================================================
   Next Cube Pro -- rewards for the activity streak
   (part of ProgressionSystem)

   Three kinds of rewards, all taken by hand in the streak window:
   - a chest for every week: the more days with solves, the better it is;
   - the fire road: presents for the length of the current streak;
   - goals of the month with different conditions.
   ============================================================ */
(function () {
    const IMAGES = './images/streak/';
    // Best first. chance: how often the chest also has a random item inside
    const CHESTS = [
        { id: 'diamond', days: 7, solves: 100, coins: [800, 1200], chance: 1, name: ['Алмазный', 'Diamond'] },
        { id: 'gold', days: 7, coins: [450, 700], chance: 0.6, name: ['Золотой', 'Gold'] },
        { id: 'silver', days: 5, coins: [200, 350], chance: 0.25, name: ['Серебряный', 'Silver'] },
        { id: 'wood', days: 3, coins: [80, 150], chance: 0, name: ['Деревянный', 'Wooden'] }
    ];
    const CHEST_ITEMS = ['freezes', 'freezes', 'dnfInsurance', 'coinBoosters'];
    const CHEST_WEEKS = 4; // a chest waits this many weeks
    const FIRST_MONTH = '2026-12'; // the goals began here

    // [days in a row, coins, items, picture]
    const ROAD = [
        [3, 60, {}, 'flame'], [5, 100, {}, 'gift'], [7, 150, { freezes: 1 }, 'medal-bronze'],
        [10, 200, {}, 'amber'], [14, 300, { dnfInsurance: 1 }, 'gift-blue'], [21, 400, {}, 'medal-silver'],
        [30, 600, { coinBoosters: 1 }, 'sapphire'], [45, 800, { freezes: 1 }, 'gift'], [60, 1000, { freezes: 2 }, 'medal-gold'],
        [75, 1200, { dnfInsurance: 2 }, 'ruby'], [100, 2000, { coinBoosters: 1 }, 'trophy'], [150, 2500, { freezes: 2 }, 'diamond'],
        [200, 3000, { coinBoosters: 2 }, 'chest-gold'], [300, 4000, { freezes: 3 }, 'chest-diamond'], [365, 6000, { freezes: 3, coinBoosters: 3 }, 'crown']
    ];

    const longest = (days, test) => {
        let run = 0, best = 0;
        days.forEach((day, i) => { run = test(day, days[i - 1], run) ? run + 1 : 0; best = Math.max(best, run); });
        return best;
    };
    const count = (days, test) => days.filter(test).length;
    // done(days of the month) -> how much is done; a day: { date, n, puzzles, early, late, morning, evening, faults, tasks }
    const GOALS = [
        { id: 'weekends', target: 3, coins: 250, image: 'gift-blue', name: ['Воин выходных', 'Weekend Warrior'], text: ['Собирай и в субботу, и в воскресенье: 3 выходных за месяц.', 'Solve on both Saturday and Sunday on 3 weekends of the month.'],
            done: days => days.filter((day, i) => day.date.getDay() === 6 && day.n && days[i + 1]?.n).length },
        { id: 'early', target: 5, coins: 250, image: 'amber', name: ['Утренний огонь', 'Morning Fire'], text: ['5 дней со сборкой раньше 9:00.', '5 days with a solve before 9:00.'], done: days => count(days, x => x.early) },
        { id: 'late', target: 5, coins: 200, image: 'flame', name: ['Вечерний огонь', 'Evening Fire'], text: ['5 дней со сборкой после 21:00.', '5 days with a solve after 21:00.'], done: days => count(days, x => x.late) },
        { id: 'twice', target: 5, coins: 300, image: 'medal-bronze', name: ['Утром и вечером', 'Morning and Evening'], text: ['5 дней со сборками и до 12:00, и после 18:00.', '5 days with solves both before 12:00 and after 18:00.'], done: days => count(days, x => x.morning && x.evening) },
        { id: 'puzzles', target: 5, coins: 300, image: 'gift', name: ['Не только кубик', 'More Than One Cube'], text: ['5 дней, когда собраны хотя бы 2 разные головоломки.', '5 days with at least 2 different puzzles.'], done: days => count(days, x => x.puzzles.size >= 2) },
        { id: 'clean', target: 3, coins: 300, image: 'diamond', name: ['Чистое пламя', 'Clean Flame'], text: ['3 дня от 10 сборок без единого +2 и DNF.', '3 days of 10 or more solves with no +2 or DNF.'], done: days => count(days, x => x.n >= 10 && !x.faults) },
        { id: 'growing', target: 4, coins: 350, image: 'sapphire', name: ['Огонь разгорается', 'Growing Fire'], text: ['4 дня подряд, в каждый сборок больше, чем в прошлый.', '4 days in a row, each with more solves than the one before.'],
            done: days => { let run = 0, best = 0; days.forEach((day, i) => { run = !day.n ? 0 : run && day.n > days[i - 1].n ? run + 1 : 1; best = Math.max(best, run); }); return best; } },
        { id: 'big', target: 3, coins: 400, image: 'ruby', name: ['Три больших дня', 'Three Big Days'], text: ['3 дня по 100 сборок и больше.', '3 days of 100 solves or more.'], done: days => count(days, x => x.n >= 100) },
        { id: 'days20', target: 20, coins: 400, image: 'medal-silver', name: ['Двадцать огней', 'Twenty Fires'], text: ['20 дней со сборками за месяц.', '20 days with solves this month.'], done: days => count(days, x => x.n) },
        { id: 'volume', target: 1000, coins: 500, image: 'medal-gold', name: ['Тысяча за месяц', 'Thousand a Month'], text: ['1000 сборок за месяц.', '1000 solves this month.'], done: days => days.reduce((sum, x) => sum + x.n, 0) },
        { id: 'tasks', target: 5, coins: 500, items: { dnfInsurance: 1 }, image: 'trophy', name: ['Всё по плану', 'All According to Plan'], text: ['5 дней, когда выполнены все три задания дня.', '5 days with all three daily tasks completed.'], done: days => count(days, x => x.tasks) },
        { id: 'hot', target: 7, coins: 600, items: { coinBoosters: 1 }, image: 'chest-gold', name: ['Горячая неделя', 'Hot Week'], text: ['7 дней подряд хотя бы по 25 сборок.', '7 days in a row with at least 25 solves each.'], done: days => longest(days, x => x.n >= 25) },
        { id: 'full', target: 0, coins: 1500, items: { freezes: 2 }, image: 'crown', name: ['Месяц без пропусков', 'Full Month'], text: ['Собирай каждый день месяца. Заморозка здесь не считается.', 'Solve on every day of the month. Freezes do not count here.'], done: days => count(days, x => x.n) }
    ];

    window.STREAK_REWARDS = { CHESTS, ROAD, GOALS };

    extendClass(ProgressionSystem, class {
        _shiftDay(date, days) { const next = new Date(date); next.setDate(next.getDate() + days); return next; }

        // ── What there is to take ──

        // [{ id, ready, claimed, coins, items, ... }] of each kind
        _streakRewards() {
            const m = this._metrics();
            return { chests: this._weekChests(m), road: this._fireRoad(m), goals: this._monthGoals(m) };
        }

        // This week first
        _weekChests(m) {
            const today = this._dateFromKey(this._dateKey());
            const sunday = window.settingsManager?.settings?.weekStart === 'sunday';
            const thisWeek = this._shiftDay(today, -((today.getDay() + (sunday ? 0 : 6)) % 7));
            return Array.from({ length: CHEST_WEEKS + 1 }, (_, i) => {
                const start = this._shiftDay(thisWeek, -7 * i);
                const days = Array.from({ length: 7 }, (_, d) => {
                    const date = this._shiftDay(start, d);
                    return { date, n: m.dayCounts[this._dateKey(date)] || 0 };
                });
                const active = count(days, x => x.n), solves = days.reduce((sum, x) => sum + x.n, 0);
                const chest = CHESTS.find(x => active >= x.days && solves >= (x.solves || 0)) || null;
                // Named by the Monday inside, so changing the first day of the week does not give a second chest
                const middle = this._shiftDay(start, 3);
                const id = `chest:${this._dateKey(this._shiftDay(middle, -((middle.getDay() + 6) % 7)))}`;
                const claimed = !!this.state.rewardLedger[id];
                const ready = !claimed && !!chest && (i > 0 || chest.id === 'diamond');
                return { id, start, days, active, solves, chest, claimed, ready, ...(ready ? this._chestContents(id, chest) : {}) };
            });
        }

        // Random, but the same on every device
        _chestContents(id, chest) {
            const random = this._seeded(`${this._identity()}:${id}`), [from, to] = chest.coins;
            const coins = Math.round((from + random() * (to - from)) / 10) * 10;
            const items = random() < chest.chance ? { [CHEST_ITEMS[Math.floor(random() * CHEST_ITEMS.length)]]: 1 } : {};
            return { coins, items, image: `chest-${chest.id}` };
        }

        _fireRoad(m) {
            const today = this._dateFromKey(this._dateKey());
            const lastDay = m.dayCounts[this._dateKey(today)] || this.getFrozenDays().has(this._dateKey(today)) ? 0 : -1;
            const start = this._shiftDay(today, lastDay - Math.max(0, m.streak - 1));
            const taken = {}; // days -> when it was last taken
            Object.entries(this.state.rewardLedger).forEach(([id, entry]) => {
                const [kind, days] = id.split(':');
                if (kind === 'streak') taken[days] = Math.max(taken[days] || 0, entry.at);
            });
            return ROAD.map(([days, coins, items, image]) => {
                const claimed = m.streak > 0 && (taken[days] || 0) >= start.getTime();
                return { id: `streak:${days}:${this._dateKey(start)}`, days, coins, items, image, claimed, ready: !claimed && m.streak >= days, current: Math.min(m.streak, days) };
            });
        }

        // This month, and what was left untaken in the last one
        _monthGoals(m) {
            const now = this._dateFromKey(this._dateKey());
            const months = [now, new Date(now.getFullYear(), now.getMonth() - 1, 1)].filter(x => this._dateKey(x).slice(0, 7) >= FIRST_MONTH);
            const from = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), byDay = {};
            for (const solve of m.solves) {
                if (solve.timestamp < from) continue;
                const date = new Date(solve.timestamp), hour = date.getHours(), key = this._dateKey(date);
                const day = byDay[key] ||= { n: 0, puzzles: new Set() };
                day.n++;
                day.puzzles.add(solve.discipline);
                if (hour < 9) day.early = true;
                if (hour >= 21) day.late = true;
                if (hour < 12) day.morning = true;
                if (hour >= 18) day.evening = true;
                if (solve.dnf || solve.penalty) day.faults = true;
            }
            return months.flatMap((first, back) => {
                const year = first.getFullYear(), month = first.getMonth();
                const days = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
                    const date = new Date(year, month, i + 1), key = this._dateKey(date);
                    return { n: 0, puzzles: new Set(), ...byDay[key], date, tasks: !!this.state.inventoryLedger[`dailyBonus:${key}`] };
                });
                return GOALS.map(goal => {
                    const id = `month:${this._dateKey(first).slice(0, 7)}:${goal.id}`, target = goal.target || days.length;
                    const current = Math.min(goal.done(days), target), claimed = !!this.state.rewardLedger[id];
                    return { id, goal, first, back, current, target, claimed, ready: !claimed && current >= target, coins: goal.coins, items: goal.items || {}, image: goal.image };
                });
            }).filter(x => !x.back || x.ready);
        }

        _readyStreakRewards(all = this._streakRewards()) { return [...all.chests, ...all.road, ...all.goals].filter(x => x.ready); }

        // ── Taking ──

        claimStreakRewards(ids) {
            if (!this._requireAuth('progression')) return;
            const rewards = this._readyStreakRewards().filter(x => ids.includes(x.id));
            if (!rewards.length) return;
            const items = {};
            let coins = 0;
            rewards.forEach(reward => {
                coins += this._claim(reward.id, reward.coins);
                Object.entries(reward.items).forEach(([type, amount]) => {
                    if (this._grantInventory(`${reward.id}:${type}`, type, amount)) items[type] = (items[type] || 0) + amount;
                });
            });
            this._save();
            this._showStreakPrize(rewards, coins, items);
            this.scheduleEvaluation('streakReward');
        }

        _showStreakPrize(rewards, coins, items) {
            const ru = this._lang() === 'ru', [first] = rewards, single = rewards.length === 1;
            const image = single ? (first.chest ? `${first.image}-open` : first.image) : 'chest-gold-open';
            const names = ru
                ? { freezes: 'Заморозка', dnfInsurance: 'Страховка от DNF', coinBoosters: 'Удвоитель монет' }
                : { freezes: 'Streak Freeze', dnfInsurance: 'DNF Insurance', coinBoosters: 'Coin Doubler' };
            DOM('streakPrizeImage').src = `${IMAGES}${image}.png`;
            DOM('streakPrizeTitle').textContent = single ? this._streakRewardName(first) : `${ru ? 'Наград получено' : 'Rewards taken'}: ${rewards.length}`;
            DOM('streakPrizeList').innerHTML = `<li>${this._assetIcon('coins')}<strong>+${this._formatCoins(coins)}</strong></li>`
                + Object.entries(items).map(([type, amount]) => `<li>${this._assetIcon(type)}<strong>${names[type]}${amount > 1 ? ` × ${amount}` : ''}</strong></li>`).join('');
            DOM('streakPrizeClose').textContent = ru ? 'Отлично' : 'Great';
            DOM('streakPrizeOverlay').classList.add('visible');
            DOM('streakPrizeClose').focus({ preventScroll: true });
        }

        closeStreakPrize() { DOM('streakPrizeOverlay').classList.remove('visible'); }

        _streakRewardName(reward) {
            const ru = this._lang() === 'ru', at = ru ? 0 : 1;
            if (reward.chest) return `${reward.chest.name[at]} ${ru ? 'сундук' : 'chest'}`;
            return reward.goal ? reward.goal.name[at] : this._daysText(reward.days);
        }

        _daysText(n) {
            if (this._lang() !== 'ru') return `${n} ${n === 1 ? 'day' : 'days'}`;
            const tens = n % 100, ones = n % 10;
            return `${n} ${tens > 10 && tens < 20 ? 'дней' : ones === 1 ? 'день' : ones > 1 && ones < 5 ? 'дня' : 'дней'}`;
        }

        // ── Window ──

        _bindStreakRewards() {
            document.querySelectorAll('[data-streak-tab]').forEach(tab => tab.addEventListener('click', () => this.showStreakTab(tab.dataset.streakTab)));
            DOM('streakRewards').addEventListener('click', event => {
                const button = event.target.closest('[data-streak-claim]');
                if (!button) return;
                const id = button.dataset.streakClaim;
                this.claimStreakRewards(id === 'all' ? this._readyStreakRewards().map(x => x.id) : [id]);
            });
            DOM('streakPrizeClose').addEventListener('click', () => this.closeStreakPrize());
            DOM('streakPrizeOverlay').addEventListener('click', event => { if (event.target.id === 'streakPrizeOverlay') this.closeStreakPrize(); });
        }

        showStreakTab(name) {
            document.querySelectorAll('[data-streak-tab]').forEach(tab => {
                tab.classList.toggle('active', tab.dataset.streakTab === name);
                tab.setAttribute('aria-pressed', String(tab.dataset.streakTab === name));
            });
            DOM('streakCalendarPanel').classList.toggle('hidden', name !== 'calendar');
            DOM('streakRewards').classList.toggle('hidden', name !== 'rewards');
            this.updateStreakRewards();
        }

        // The dot on the fire button, and the window if it is open
        updateStreakRewards() {
            if (!DOM('streakRewards')) return;
            const all = this._streakRewards(), ready = this._readyStreakRewards(all).length;
            const signedIn = !!(window.CubeAuth?.getCurrentUser?.()?.uid || AppStorage.getJSON('authUser')?.uid);
            DOM('streakButton')?.classList.toggle('has-reward', signedIn && ready > 0);
            const badge = DOM('streakRewardsCount');
            badge.textContent = ready;
            badge.classList.toggle('hidden', !ready);
            if (signedIn && this._streakReadyCount !== undefined && ready > this._streakReadyCount) {
                this._news(this._lang() === 'ru' ? 'Тебя ждёт награда за ударный режим' : 'A streak reward is waiting for you', null);
            }
            this._streakReadyCount = ready;
            if (DOM('streakOverlay').classList.contains('visible') && !DOM('streakRewards').classList.contains('hidden')) this._renderStreakRewards(all, ready);
        }

        _prizeText(coins, items = {}) {
            return `<span class="streak-prize-line"><b>${this._formatCoins(this._rewardAmount(coins))}</b>${this._assetIcon('coins', 'inline-economy-icon')}${Object.entries(items).map(([type, amount]) => `<b>+${amount}</b>${this._assetIcon(type, 'inline-economy-icon')}`).join('')}</span>`;
        }

        _claimButton(reward, text) { return `<button class="skin-btn buy" type="button" data-streak-claim="${reward.id}">${text}</button>`; }

        _renderStreakRewards(all, ready) {
            const ru = this._lang() === 'ru', at = ru ? 0 : 1, locale = ru ? 'ru-RU' : 'en-US';
            const take = ru ? 'Забрать' : 'Take', taken = ru ? 'Получено' : 'Taken';
            const picture = (name, className) => `<img class="${className}" src="${IMAGES}${name}.png" alt="">`;
            const dayMonth = date => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date);

            const takeAll = ready > 1 ? `<button class="skin-btn buy streak-take-all" type="button" data-streak-claim="all">${ru ? 'Забрать всё' : 'Take all'} (${ready})</button>` : '';

            // Week
            const [week, ...before] = all.chests;
            const waiting = [week, ...before].filter(x => x.ready).map(x => `<article class="streak-chest-ready">${picture(x.image, '')}<div><h4>${this._streakRewardName(x)}</h4><p>${dayMonth(x.start)} – ${dayMonth(x.days[6].date)}</p></div>${this._claimButton(x, ru ? 'Открыть' : 'Open')}</article>`).join('');
            const today = this._dateKey();
            const dots = week.days.map(day => {
                const key = this._dateKey(day.date);
                return `<li class="${day.n ? 'done' : ''} ${key === today ? 'today' : ''}"><i>${day.n ? uiIcon('fire') : ''}</i>${new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day.date)}</li>`;
            }).join('');
            const ladder = [...CHESTS].reverse().map(chest => {
                const condition = ru
                    ? this._daysText(chest.days) + (chest.solves ? ` и ${chest.solves} сборок` : '')
                    : this._daysText(chest.days) + (chest.solves ? ` and ${chest.solves} solves` : '');
                const extra = chest.chance === 1 ? (ru ? 'и предмет' : 'and an item') : chest.chance ? (ru ? 'и шанс на предмет' : 'and a chance of an item') : '';
                return `<li class="${week.chest?.id === chest.id ? 'active' : ''}">${picture(`chest-${chest.id}`, '')}<b>${chest.name[at]}</b><span>${condition}</span><span class="streak-prize-line"><b>${chest.coins.map(x => this._formatCoins(this._rewardAmount(x))).join('–')}</b>${this._assetIcon('coins', 'inline-economy-icon')}</span><small>${extra}</small></li>`;
            }).join('');

            // Road
            const road = all.road.map(x => `<li class="${x.claimed ? 'claimed' : x.ready ? 'ready' : ''}">${picture(x.image, '')}<b>${this._daysText(x.days)}</b>${this._prizeText(x.coins, x.items)}${x.ready ? this._claimButton(x, take) : `<small>${x.claimed ? taken : `${x.current} / ${x.days}`}</small>`}</li>`).join('');

            // Month: ready, then in progress, then taken
            const order = x => x.ready ? 0 : x.claimed ? 2 : 1;
            const goals = [...all.goals].sort((a, b) => order(a) - order(b) || b.current / b.target - a.current / a.target).map(x => {
                const month = x.back ? ` <em>${new Intl.DateTimeFormat(locale, { month: 'long' }).format(x.first)}</em>` : '';
                const state = x.ready ? this._claimButton(x, take) : `<small>${x.claimed ? taken : `${this._formatCoins(x.current)} / ${this._formatCoins(x.target)}`}</small>`;
                return `<article class="streak-goal ${x.claimed ? 'claimed' : x.ready ? 'ready' : ''}">${picture(x.image, '')}<div><h4>${x.goal.name[at]}${month}</h4><p>${x.goal.text[at]}</p><div class="achievement-bar"><i style="width:${Math.floor(x.current / x.target * 100)}%"></i></div></div><div class="streak-goal-side">${this._prizeText(x.coins, x.items)}${state}</div></article>`;
            }).join('');

            DOM('streakRewards').innerHTML = `${takeAll}
                <section class="streak-week">
                    <h3>${ru ? 'Сундук недели' : 'Chest of the Week'}</h3>
                    ${waiting}
                    <div class="streak-week-now">${picture(`chest-${(week.chest || CHESTS[CHESTS.length - 1]).id}`, week.chest ? '' : 'locked')}<div><p>${this._weekText(week)}</p><ul class="streak-week-days">${dots}</ul></div></div>
                    <ul class="streak-ladder">${ladder}</ul>
                </section>
                <section>
                    <h3>${ru ? 'Путь огня' : 'Fire Road'}</h3>
                    <p class="streak-note">${ru ? 'Подарки за дни подряд. Если ударный режим прервётся, путь начнётся заново, и подарки можно будет получить ещё раз.' : 'Presents for days in a row. If the streak breaks, the road starts again and the presents can be taken once more.'}</p>
                    <ul class="streak-road">${road}</ul>
                </section>
                <section>
                    <h3>${ru ? 'Цели месяца' : 'Goals of the Month'}</h3>
                    <p class="streak-note">${ru ? 'Каждый месяц цели начинаются заново.' : 'The goals start again every month.'}</p>
                    ${goals}
                </section>`;
        }

        // What to do for a better chest this week
        _weekText(week) {
            const ru = this._lang() === 'ru', at = ru ? 0 : 1;
            if (week.claimed) return ru ? 'Сундук этой недели уже открыт. Новый начнётся со следующей недели.' : 'This week\'s chest is already open. The next one starts next week.';
            if (week.ready) return ru ? 'Это лучший сундук, его можно открыть уже сейчас!' : 'This is the best chest, and you can open it right now!';
            const today = this._dateKey(), left = count(week.days, x => !x.n && this._dateKey(x.date) >= today);
            const next = [...CHESTS].reverse().find(x => (week.active < x.days || week.solves < (x.solves || 0)) && week.active + left >= x.days);
            const parts = [];
            if (week.chest) parts.push(ru ? `Сейчас у тебя ${week.chest.name[0].toLowerCase()} сундук, он откроется, когда неделя закончится.` : `You have a ${week.chest.name[1].toLowerCase()} chest now. It opens when the week is over.`);
            if (next) {
                const days = Math.max(0, next.days - week.active), solves = Math.max(0, (next.solves || 0) - week.solves);
                const need = [days ? this._daysText(days) : '', solves ? (ru ? `сборок: ${solves}` : `solves: ${solves}`) : ''].filter(Boolean).join(', ');
                const name = next.name[at].toLowerCase();
                parts.push(ru ? `До сундука «${next.name[0]}» осталось: ${need}.` : `Left for the ${name} chest: ${need}.`);
            } else if (!week.chest) parts.push(ru ? 'На этой неделе сундука уже не будет. Начни следующую с первого дня!' : 'No chest this week any more. Start the next one from its first day!');
            return parts.join(' ');
        }
    });
})();
