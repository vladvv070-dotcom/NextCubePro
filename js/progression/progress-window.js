/* ============================================================
   Next Cube Pro -- progress window: achievements and daily tasks
   (part of ProgressionSystem)
   The catalogs are in progression-data.js and daily-tasks.js.
   ============================================================ */
extendClass(ProgressionSystem, class {

    // ── Daily tasks ──

    // The person's level at the start of the day; tasks are chosen and checked by it
    _person() {
        const m = this._metrics(), today = this._dateKey(), puzzles = {};
        const midnight = this._dateFromKey(today).getTime();
        const best = value => Number.isFinite(value) ? value : null;
        for (const [puzzle, all] of Object.entries(m.byDisc)) {
            const list = all.filter(x => x.timestamp < midnight);
            if (!list.length) continue;
            const usual = list.length >= 12 ? CubeStats.average(this._results(list.slice(-100))) : null;
            puzzles[puzzle] = {
                count: list.length, usual: best(usual), pb: CubeStats.min(this._results(list)),
                ao5: this._bestAvg(list, 5), ao12: this._bestAvg(list, 12)
            };
        }
        // The main puzzle is the one solved most in the last 200 solves
        const lately = {};
        m.solves.filter(x => x.timestamp < midnight).slice(-200).forEach(x => { lately[x.discipline] = (lately[x.discipline] || 0) + 1; });
        const main = Object.keys(lately).sort((a, b) => lately[b] - lately[a])[0] || null;
        const lastDays = Array.from({ length: 7 }, (_, i) => {
            const day = this._dateFromKey(today);
            day.setDate(day.getDate() - i - 1);
            return m.dayCounts[this._dateKey(day)] || 0;
        });
        const counts = Object.entries(m.dayCounts).filter(([day]) => day < today).sort().slice(-14).map(([, n]) => n);
        return {
            puzzles, main,
            perDay: counts.length ? Math.round(counts.reduce((a, b) => a + b, 0) / counts.length) : 0,
            yesterday: lastDays[0], weekBest: Math.max(...lastDays)
        };
    }

    // The same person gets the same tasks on every device
    _seeded(seed) {
        let state = 2166136261;
        for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
        return () => {
            state = (state + 0x6D2B79F5) | 0;
            let t = Math.imul(state ^ (state >>> 15), 1 | state);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    ensureDaily() {
        const date = this._dateKey(), ownerId = this._identity(), day = this.state.daily;
        const current = day?.date === date && day.ownerId === ownerId && !!day.person;
        // Tasks given before the history came from the cloud do not know the person's level
        const blind = current && !day.person.main && !Object.keys(day.completed).length;
        if (current && !blind) return;
        const person = this._person();
        if (current && !person.main) return;
        // Tasks of the last week do not come again
        const recent = (this.state.recentTasks || []).filter(id => !day || day.date !== date || !day.ids.includes(id));
        const ids = window.DAILY_TASKS.choose(person, this._seeded(`${ownerId}:${date}`), recent);
        this.state.recentTasks = [...recent, ...ids].slice(-21);
        this.state.daily = { date, ownerId, ids, person, completed: {}, bonusClaimed: false, createdAt: Date.now(), updatedAt: Date.now() };
        this._save();
    }

    // The same day on two devices
    _mergeDaily(local, remote) {
        if (!local || !remote) return local || remote || null;
        if (local.date !== remote.date) return remote.date > local.date ? remote : local;
        if (!local.person !== !remote.person) return local.person ? local : remote; // before 2.18.0
        if (!local.person) return local;
        const owner = window.CubeAuth?.getCurrentUser?.()?.uid;
        if (local.ownerId !== remote.ownerId) return remote.ownerId === owner ? remote : local;
        if (local.ids.join() !== remote.ids.join()) {
            const done = day => Object.keys(day.completed || {}).length;
            if (done(local) !== done(remote)) return done(local) > done(remote) ? local : remote;
            if (!local.person.main !== !remote.person.main) return local.person.main ? local : remote;
            return local.createdAt <= remote.createdAt ? local : remote;
        }
        return {
            ...(remote.updatedAt > local.updatedAt ? remote : local),
            completed: { ...(remote.completed || {}), ...(local.completed || {}) },
            bonusClaimed: !!(remote.bonusClaimed || local.bonusClaimed)
        };
    }

    _todaySolves(m) { return m.solves.filter(x => this._dateKey(new Date(x.timestamp)) === this.state.daily.date); }

    // ── Checking ──

    evaluate() {
        this.ensureDaily();
        const m = this._metrics(), day = this.state.daily, ru = this._lang() === 'ru';
        let changed = false;

        const today = this._todaySolves(m);
        day.ids.forEach(id => {
            const task = window.DAILY_TASKS.get(id);
            if (!task || day.completed[id] || !window.DAILY_TASKS.progress(task, today, day.person).done) return;
            day.completed[id] = Date.now();
            changed = true;
            const amount = this._claim(`daily:${day.date}:${id}`, task.reward);
            if (amount) this._news(`+${this._formatCoins(amount)} · ${this._text(task.name)}`, 'coins');
        });
        if (!day.bonusClaimed && day.ids.every(id => day.completed[id])) {
            day.bonusClaimed = changed = true;
            if (this._grantInventory(`dailyBonus:${day.date}`, 'freezes', 1)) this._news(ru ? 'Идеальный день: +1 заморозка' : 'Perfect day: +1 freeze', 'freezes');
        }

        // Coins for one achievement can unlock the next one, so look again until nothing is new
        const unlocked = [];
        let coins = 0;
        for (let found = true; found;) {
            m.facts = null;
            const news = this.catalog.achievements.filter(item => !this.state.unlocked[item.id] && window.ACHIEVEMENTS.progress(item, m, this).done);
            news.forEach(item => {
                this.state.unlocked[item.id] = Date.now();
                coins += this._claim(`achievement:${item.id}`, item.reward);
            });
            unlocked.push(...news);
            found = news.length > 0;
        }
        if (unlocked.length) changed = true;
        if (coins) {
            const title = unlocked.length === 1 ? this._text(unlocked[0].name) : `${ru ? 'Новых достижений' : 'New achievements'}: ${unlocked.length}`;
            this._news(`+${this._formatCoins(coins)} · ${title}`, 'coins');
        }

        if (changed) { day.updatedAt = Date.now(); this._save(); } else this.render();
    }

    // Several rewards at once are shown one after another
    _news(text, asset) {
        const now = Date.now(), at = Math.max(now, this._nextNewsAt || 0);
        this._nextNewsAt = at + 2600;
        setTimeout(() => this._toast(text, 'info', asset), at - now);
    }

    // ── Window ──

    _renderAchievements() {
        const ru = this._lang() === 'ru', m = this._metrics(), list = this.catalog.achievements;
        const names = ru
            ? { all: 'Все', solves: 'Сборки', speed: 'Скорость', puzzles: 'Головоломки', days: 'Дни', accuracy: 'Точность и удача', game: 'Монеты и задания' }
            : { all: 'All', solves: 'Solves', speed: 'Speed', puzzles: 'Puzzles', days: 'Days', accuracy: 'Accuracy & Luck', game: 'Coins & Tasks' };
        const active = this.achievementGroup || 'all';
        const inGroup = group => group === 'all' ? list : list.filter(item => window.ACHIEVEMENTS.group(item) === group);
        const openedAt = item => this.state.unlocked[item.id] || 0;
        const chips = ['all', ...window.ACHIEVEMENTS.groups].map(group => {
            const items = inGroup(group);
            return `<button class="skin-chip ${group === active ? 'active' : ''}" type="button" aria-pressed="${group === active}" data-achievement-group="${group}">${names[group]} <small>${items.filter(openedAt).length}/${items.length}</small></button>`;
        }).join('');

        // The closest to being unlocked first, the unlocked ones last
        const cards = inGroup(active).map(item => {
            const at = openedAt(item), progress = at ? null : window.ACHIEVEMENTS.progress(item, m, this);
            const part = !progress ? 1 : 'limit' in progress ? (progress.best ? progress.limit / progress.best : 0) : progress.current / progress.target;
            return { item, at, progress, part: Math.min(part, 1) };
        }).sort((a, b) => (a.at ? 1 : 0) - (b.at ? 1 : 0) || b.at - a.at || b.part - a.part);

        const panel = DOM('progressionAchievements'), scrolled = panel.querySelector('.achievement-groups')?.scrollLeft || 0;
        panel.innerHTML = `<div class="skin-chips achievement-groups">${chips}</div>` + cards.map(({ item, at, progress, part }) => {
            let status = ru ? 'Получено' : 'Unlocked';
            if (progress) {
                status = 'limit' in progress
                    ? (progress.best ? `${ru ? 'Сейчас' : 'Now'} ${this.timer.formatTime(progress.best)}` : (ru ? 'Ещё нет' : 'Not yet'))
                    : `${this._formatCoins(progress.current)} / ${this._formatCoins(progress.target)}`;
            }
            const bar = at ? '' : `<div class="achievement-bar"><i style="width:${Math.floor(part * 100)}%"></i></div>`;
            return `<article class="achievement-card ${at ? 'unlocked' : ''}"><div class="achievement-icon">${uiIcon(at ? 'trophy' : 'lock')}</div><div class="achievement-copy"><h3>${this._text(item.name)}</h3><p>${this._text(item.description)}</p><span>${status}</span>${bar}</div><strong>+${this._formatCoins(item.reward)} ${this._assetIcon('coins', 'inline-economy-icon')}</strong></article>`;
        }).join('');
        panel.querySelector('.achievement-groups').scrollLeft = scrolled;
    }

    _renderDailyTasks() {
        const ru = this._lang() === 'ru', day = this.state.daily, today = this._todaySolves(this._metrics());
        const levels = ru ? { easy: 'Лёгкое', medium: 'Среднее', hard: 'Сложное' } : { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);
        const left = Math.max(1, Math.ceil((midnight - Date.now()) / 60000)), hours = Math.floor(left / 60);
        const wait = ru ? `${hours ? `${hours} ч ` : ''}${left % 60} мин` : `${hours ? `${hours} h ` : ''}${left % 60} min`;
        const puzzle = this.timer.sessions?.[this.timer.currentSessionId]?.discipline || '3x3';
        const hint = ru ? 'Выполни все 3 задания и получи заморозку.' : 'Complete all 3 tasks to get a freeze.';

        DOM('progressionDaily').innerHTML = `<p class="daily-perfect-hint">${this._assetIcon('freezes')}<span>${hint} ${ru ? 'Новые задания через' : 'New tasks in'} ${wait}.</span></p>` + day.ids.map(id => {
            const task = window.DAILY_TASKS.get(id);
            if (!task) return '';
            const done = !!day.completed[id];
            const progress = window.DAILY_TASKS.progress(task, today, day.person);
            const current = done ? progress.target : progress.current;
            const known = day.person.puzzles[puzzle]?.usual ? puzzle : day.person.main;
            return `<article class="daily-task-card level-${task.level} ${done ? 'completed' : ''}">
                <div><span>${uiIcon(done ? 'check-circle' : 'circle-dashed')}</span><div class="daily-task-name"><h3>${this._text(task.name)}</h3><em class="daily-task-level">${levels[task.level]}</em></div><p>${this._text(task.description)}${this._goalText(task, day.person, known)}</p></div>
                <strong>+${task.reward} ${this._assetIcon('coins', 'inline-economy-icon')}</strong>
                <div class="daily-task-progress"><i style="width:${Math.round(current / progress.target * 100)}%"></i></div>
                <small>${done ? (ru ? 'Выполнено' : 'Done') : `${current} / ${progress.target}`}</small>
            </article>`;
        }).join('');
    }

    // "3x3: AO5 < 14.20" -- what the percents mean for this person
    _goalText(task, person, puzzle) {
        const goal = window.DAILY_TASKS.goal(task, person, puzzle);
        if (!goal) return '';
        const [sign, ...values] = goal.parts, times = values.map(value => this.timer.formatTime(value));
        const name = ScrambleGenerator.getLabel(goal.puzzle).replace(' Cube', '');
        const text = sign === '–' ? times.join(' – ') : sign === '±' ? `${this._lang() === 'ru' ? 'разница до' : 'within'} ${times[0]}` : `${sign.replace('<', '&lt;')} ${times[0]}`;
        return ` <b>${name}: ${text}</b>`;
    }
});
