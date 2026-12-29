/* ============================================================
   Next Cube Pro -- how achievements are checked

   An achievement has a condition "kind:number:number"; the kinds are here.
   A kind gives the progress [current, target], or, for speed, the best
   time so far and the limit: { best, limit }.
   ============================================================ */
(function () {
    const GROUPS = ['solves', 'speed', 'puzzles', 'days', 'accuracy', 'game'];
    const PUZZLE_NAMES = {
        pyraminx: ['Пирамидка', 'Pyraminx'], megaminx: ['Мегаминкс', 'Megaminx'], skewb: ['Скьюб', 'Skewb']
    };
    const puzzleName = id => PUZZLE_NAMES[id] || [id, id];
    const number = (value, lang) => Number(value).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');
    const both = make => ({ ru: make('ru'), en: make('en') });
    const limitText = (seconds, ru) => seconds >= 120 && seconds % 60 === 0
        ? `${seconds / 60} ${ru ? 'мин.' : 'minutes'}` : `${seconds} ${ru ? 'сек.' : 'seconds'}`;
    const clock = hour => `${String(hour % 24).padStart(2, '0')}:00`;
    const EVENTS = {
        layoutChanged: ['Сменить вид интерфейса в настройках.', 'Change the interface layout in the settings.'],
        imageSaved: ['Сохранить картинку со статистикой.', 'Save a picture with your statistics.']
    };
    const DATES = { '1-1': ['Сделать сборку 1 января.', 'Solve on January 1.'], '2-29': ['Сделать сборку 29 февраля.', 'Solve on February 29.'] };

    const simple = (group, ru, en, check) => ({
        group, check,
        text: p => ({ ru: ru.replace('#', number(p[0], 'ru')), en: en.replace('#', number(p[0], 'en')) })
    });

    // check(numbers, metrics, facts, progression)
    const KINDS = {
        total: simple('solves', 'Сборок за всё время: #.', 'Solves of all time: #.', (p, m) => [m.total, p[0]]),
        dayCount: simple('solves', 'Сборок за один день: #.', 'Solves in one day: #.', (p, m) => [Object.values(m.dayCounts).reduce((a, b) => Math.max(a, b), 0), p[0]]),
        solveTime: simple('solves', 'Часов чистого времени сборок: #.', 'Hours of pure solving time: #.', (p, m, facts) => [Math.floor(facts.seconds / 3600), p[0]]),
        ao: { group: 'solves', check: (p, m) => [Object.values(m.byDisc).reduce((best, list) => Math.max(best, list.length), 0), p[0]] },

        single: { group: 'speed', text: p => both(lang => lang === 'ru' ? `Сборка быстрее ${p[0]} сек.` : `Solve faster than ${p[0]} seconds.`), check: (p, m) => ({ best: m.pb, limit: p[0] }) },
        avg: {
            group: 'speed',
            text: p => both(lang => lang === 'ru' ? `AO${p[0]} меньше ${p[1]} сек.` : `AO${p[0]} under ${p[1]} seconds.`),
            check: (p, m, facts, progression) => ({ best: CubeStats.min(Object.values(m.byDisc).map(list => progression._bestAvg(list, p[0]))), limit: p[1] })
        },
        records: simple('speed', 'Побить свои рекорды одной сборки # раз.', 'Beat your own single records # times.', (p, m, facts) => [facts.records, p[0]]),
        better: simple('speed', 'Лучший AO100 быстрее первого на #%.', 'Best AO100 #% faster than the first one.', (p, m, facts) => [facts.improvement, p[0]]),

        disciplines: simple('puzzles', 'Собрать разных головоломок: #.', 'Different puzzles solved: #.', (p, m) => [m.disciplines.length, p[0]]),
        aoDisciplines: {
            group: 'puzzles',
            text: p => ({ ru: `Разных головоломок, где есть AO${p[0]}: ${p[1]}.`, en: `Puzzles with an AO${p[0]}: ${p[1]}.` }),
            check: (p, m) => [Object.values(m.byDisc).filter(list => list.length >= p[0]).length, p[1]]
        },
        puzzleSingle: {
            group: 'puzzles',
            text: p => ({ ru: `${puzzleName(p[0])[0]} быстрее ${limitText(p[1], true)}`, en: `${puzzleName(p[0])[1]} faster than ${limitText(p[1], false)}.` }),
            check: (p, m, facts) => ({ best: facts.singles[p[0]] ?? null, limit: p[1] })
        },
        puzzleCount: {
            group: 'puzzles',
            text: p => ({ ru: `${puzzleName(p[0])[0]}, сборок: ${number(p[1], 'ru')}.`, en: `${puzzleName(p[0])[1]} solves: ${number(p[1], 'en')}.` }),
            check: (p, m) => [m.counts[p[0]] || 0, p[1]]
        },

        streak: simple('days', 'Дней подряд со сборками: #.', 'Days in a row with solves: #.', (p, m) => [m.bestStreak, p[0]]),
        activeDays: simple('days', 'Дней, в которые ты собирал: #.', 'Days with at least one solve: #.', (p, m) => [Object.keys(m.dayCounts).length, p[0]]),
        pause: simple('days', 'Вернуться к таймеру после перерыва в # дней.', 'Come back to the timer after a break of # days.', (p, m, facts) => [facts.longestPause >= p[0] ? 1 : 0, 1]),
        night: {
            group: 'days',
            text: p => ({ ru: `Сборок с ${clock(p[0])} до ${clock(p[1])}: ${p[2]}.`, en: `Solves between ${clock(p[0])} and ${clock(p[1])}: ${p[2]}.` }),
            check: (p, m, facts) => [facts.hours.slice(p[0], p[1]).reduce((a, b) => a + b, 0), p[2]]
        },
        allHours: simple('days', 'Сделать сборку в каждый из # часов суток.', 'Solve in each of the # hours of the day.', (p, m, facts) => [facts.hours.filter(Boolean).length, p[0]]),
        date: { group: 'days', text: p => ({ ru: DATES[p[0]][0], en: DATES[p[0]][1] }), check: (p, m) => [Object.keys(m.dayCounts).some(day => day.slice(5).split('-').map(Number).join('-') === p[0]) ? 1 : 0, 1] },

        cleanStreak: simple('accuracy', 'Сборок подряд без +2 и DNF: #.', 'Solves in a row with no +2 or DNF: #.', (p, m, facts) => [facts.cleanRun, p[0]]),
        focus: { group: 'accuracy', check: (p, m) => [hasFocus(m.valid, p[0], p[1]) ? 1 : 0, 1] },
        equalPair: { group: 'accuracy', check: (p, m, facts) => [facts.equalRun >= 2 ? 1 : 0, 1] },
        equalRun: simple('accuracy', 'Сборок подряд с одинаковым временем до сотых: #.', 'Solves in a row with the same time to the hundredth: #.', (p, m, facts) => [facts.equalRun, p[0]]),
        round: simple('accuracy', 'Сборок ровно в целую секунду (.00): #.', 'Solves ending exactly on a second (.00): #.', (p, m, facts) => [facts.round, p[0]]),
        repeat: simple('accuracy', 'Получить одно и то же время # раз.', 'Get the very same time # times.', (p, m, facts) => [facts.mostRepeated, p[0]]),
        exact: {
            group: 'accuracy',
            text: p => both(lang => lang === 'ru' ? `Собрать ровно за ${(p[0] / 100).toFixed(2)}.` : `Solve in exactly ${(p[0] / 100).toFixed(2)}.`),
            check: (p, m, facts) => [facts.times.has(p[0]) ? 1 : 0, 1]
        },

        tasks: simple('game', 'Выполнить заданий дня: #.', 'Daily tasks completed: #.', (p, m, facts) => [facts.tasks, p[0]]),
        hardTasks: simple('game', 'Выполнить сложных заданий дня: #.', 'Hard daily tasks completed: #.', (p, m, facts) => [facts.hardTasks, p[0]]),
        perfectDays: simple('game', 'Дней, когда выполнены все три задания: #.', 'Days with all three tasks completed: #.', (p, m, facts) => [facts.perfectDays, p[0]]),
        chests: simple('game', 'Открыть сундуков недели: #.', 'Weekly chests opened: #.', (p, m, facts) => [facts.chests, p[0]]),
        streakGifts: simple('game', 'Получить подарков за ударный режим и цели месяца: #.', 'Streak presents and monthly goals taken: #.', (p, m, facts) => [facts.streakGifts, p[0]]),
        coins: simple('game', 'Накопить монет одновременно: #.', 'Coins held at once: #.', (p, m, facts, progression) => [progression.coins, p[0]]),
        earned: simple('game', 'Заработать монет за всё время: #.', 'Coins earned in total: #.', (p, m, facts) => [facts.earned, p[0]]),
        skins: simple('game', 'Скинов в коллекции: #.', 'Skins owned: #.', (p, m, facts, progression) => [Object.keys(progression.state.ownedSkins || {}).length, p[0]]),
        titles: simple('game', 'Титулов в коллекции: #.', 'Titles owned: #.', (p, m, facts, progression) => [Object.keys(progression.state.ownedTitles || {}).length, p[0]]),
        event: { group: 'game', text: p => ({ ru: EVENTS[p[0]][0], en: EVENTS[p[0]][1] }), check: (p, m, facts, progression) => [progression.state.events[p[0]] ? 1 : 0, 1] }
    };

    // `size` solves in a row, each within `spread` seconds of their mean
    function hasFocus(solves, size, spread) {
        for (let i = size; i <= solves.length; i++) {
            const part = solves.slice(i - size, i), mean = part.reduce((sum, x) => sum + x.effective, 0) / size;
            if (part.every(x => Math.abs(x.effective - mean) <= spread)) return true;
        }
        return false;
    }

    // Numbers that several achievements need, counted in one pass
    function collectFacts(m, state) {
        const facts = {
            seconds: 0, hours: new Array(24).fill(0), cleanRun: 0, equalRun: 0, round: 0, mostRepeated: 0, longestPause: 0,
            records: 0, improvement: 0, singles: {}, times: new Set(), tasks: 0, hardTasks: 0, perfectDays: 0, earned: 0, chests: 0, streakGifts: 0
        };
        const repeats = new Map();
        let clean = 0, equal = 0, previous = null;
        for (const solve of m.solves) {
            facts.hours[new Date(solve.timestamp).getHours()]++;
            clean = !solve.dnf && !solve.penalty ? clean + 1 : 0;
            facts.cleanRun = Math.max(facts.cleanRun, clean);
            if (previous) facts.longestPause = Math.max(facts.longestPause, (solve.timestamp - previous.timestamp) / 86400000);
            if (Number.isFinite(solve.effective)) {
                const time = Math.round(solve.effective * 100);
                facts.seconds += solve.effective;
                facts.times.add(time);
                if (time % 100 === 0) facts.round++;
                repeats.set(time, (repeats.get(time) || 0) + 1);
                facts.mostRepeated = Math.max(facts.mostRepeated, repeats.get(time));
                equal = previous && Math.round(previous.effective * 100) === time ? equal + 1 : 1;
                facts.equalRun = Math.max(facts.equalRun, equal);
            } else equal = 0;
            previous = solve;
        }
        for (const [puzzle, list] of Object.entries(m.byDisc)) {
            let best = null;
            for (const { effective } of list) {
                if (!Number.isFinite(effective) || (best !== null && effective >= best)) continue;
                if (best !== null) facts.records++;
                best = effective;
            }
            facts.singles[puzzle] = best;
            const averages = list.length > 100 ? CubeStats.rolling(list.map(x => x.effective), 100) : [];
            const first = averages.find(value => value !== null), fastest = CubeStats.min(averages);
            if (first && fastest) facts.improvement = Math.max(facts.improvement, Math.floor((1 - fastest / first) * 100 + 1e-6));
        }
        for (const [id, entry] of Object.entries(state.rewardLedger || {})) {
            facts.earned += Math.max(0, Number(entry.amount) || 0);
            if (id.startsWith('chest:')) facts.chests++;
            if (id.startsWith('streak:') || id.startsWith('month:')) facts.streakGifts++;
            if (!id.startsWith('daily:')) continue;
            facts.tasks++;
            if (window.DAILY_TASKS.get(id.split(':')[2])?.level === 'hard') facts.hardTasks++;
        }
        facts.perfectDays = Object.keys(state.inventoryLedger || {}).filter(id => id.startsWith('dailyBonus:')).length;
        return facts;
    }

    const parse = condition => {
        const [kind, ...rest] = condition.split(':');
        return { kind: KINDS[kind], params: rest.map(x => x !== '' && Number.isFinite(Number(x)) ? Number(x) : x) };
    };

    window.ACHIEVEMENTS = {
        groups: GROUPS,
        group: achievement => parse(achievement.condition).kind.group,
        text: condition => { const { kind, params } = parse(condition); return kind.text(params); },
        // { done, current, target } or { done, best, limit }
        progress(achievement, m, progression) {
            m.facts ||= collectFacts(m, progression.state);
            const { kind, params } = parse(achievement.condition);
            const result = kind.check(params, m, m.facts, progression);
            if (!Array.isArray(result)) return { ...result, done: result.best !== null && result.best < result.limit };
            const [current, target] = result;
            return { done: current >= target, current: Math.min(current, target), target };
        }
    };
})();
