/* ============================================================
   Next Cube Pro -- daily tasks

   Every day a person gets one easy, one medium and one hard task.
   A task is a kind (how it is checked, below) with numbers.
   Speed tasks are compared with the person's own usual time: the average
   of the last 100 solves of the same puzzle. So they suit everyone.
   ============================================================ */
(function () {
    const REWARDS = { easy: 100, medium: 200, hard: 300 };
    // How long a task may take, in minutes
    const TIME_LIMIT = { easy: 30, medium: 75, hard: 150 };
    const PUZZLES = {
        '2x2': ['2x2', '2x2'], '3x3': ['3x3', '3x3'], '4x4': ['4x4', '4x4'], '5x5': ['5x5', '5x5'],
        '6x6': ['6x6', '6x6'], '7x7': ['7x7', '7x7'],
        pyraminx: ['Пирамидка', 'Pyraminx'], megaminx: ['Мегаминкс', 'Megaminx'], skewb: ['Скьюб', 'Skewb']
    };

    // ── Words ──
    const plural = (n, one, few, many) => {
        const tens = n % 100, ones = n % 10;
        return tens > 10 && tens < 20 ? many : ones === 1 ? one : ones > 1 && ones < 5 ? few : many;
    };
    const solves = n => `${n} ${plural(n, 'сборку', 'сборки', 'сборок')}`;
    const solvesEn = n => `${n} ${n === 1 ? 'solve' : 'solves'}`;
    const times = n => n === 1 ? '' : ` ${n} ${plural(n, 'раз', 'раза', 'раз')}`;
    const timesEn = n => n === 1 ? '' : ` ${n} times`;
    const minutes = n => `${n} ${plural(n, 'минуту', 'минуты', 'минут')}`;
    const minutesIn = n => `${n} ${plural(n, 'минуты', 'минут', 'минут')}`;
    const faster = pct => pct < 0 ? `не медленнее обычного больше чем на ${-pct}%` : pct ? `быстрее обычного на ${pct}%` : 'быстрее обычного';
    const fasterEn = pct => pct < 0 ? `no more than ${-pct}% slower than usual` : pct ? `${pct}% faster than usual` : 'faster than usual';
    const hour = h => `${String(h % 24).padStart(2, '0')}:00`;

    // ── Checks ──
    // day: { solves, usual, person }; solves are today's, oldest first
    const finite = day => day.solves.filter(x => Number.isFinite(x.effective));
    const count = (list, test) => list.reduce((sum, x, i) => sum + (test(x, i) ? 1 : 0), 0);
    const longestRun = (list, test) => {
        let run = 0, best = 0;
        list.forEach((x, i) => { run = test(x, i, run) ? run + 1 : 0; best = Math.max(best, run); });
        return best;
    };
    // The longest chain in which every element fits the one before
    const chain = (list, fits) => {
        let run = 0, best = 0;
        list.forEach((x, i) => { run = i && fits(x, list[i - 1]) ? run + 1 : 1; best = Math.max(best, run); });
        return best;
    };
    const perPuzzle = day => {
        if (!day.groups) {
            day.groups = {};
            day.solves.forEach(x => (day.groups[x.discipline] ||= []).push(x));
        }
        return Object.values(day.groups);
    };
    const averages = (list, size) => CubeStats.rolling(list.map(x => x.effective), size).slice(0, Math.max(0, list.length - size + 1));
    const windows = (list, size) => list.slice(0, Math.max(0, list.length - size + 1)).map((x, i) => list.slice(i, i + size));
    const spread = list => Math.max(...list.map(x => x.effective)) - Math.min(...list.map(x => x.effective));
    const isClean = x => !x.dnf && !x.penalty;
    const hundredths = x => Math.round(x.effective * 100);
    const hourOf = x => new Date(x.timestamp).getHours();
    const yes = value => [value ? 1 : 0, 1];
    const bestOf = values => values.reduce((best, value) => Math.max(best, value), 0);

    // Average of `size` faster than usual by `pct`, in any puzzle
    const fastAverage = (day, size, pct) => perPuzzle(day).some(list => {
        const usual = day.usual(list[0]);
        return usual && averages(list, size).some(value => value !== null && value < usual * (1 - pct / 100));
    });

    /* A kind has:
         need(p)      how many solves it takes at least (for the time limit);
         fits(p, me)  whether the person can do it at all;
         text(p)      [Russian, English];
         check(p, day)  [current, target];
         goal(p, usual, me, puzzle)  numbers for this person, shown under the text. */
    const KINDS = {
        count: {
            need: p => p.n,
            fits: (p, me) => !p.slow || me.effort >= 90,
            text: p => [`Сделай ${solves(p.n)} за день.`, `Do ${solvesEn(p.n)} today.`],
            check: (p, day) => [day.solves.length, p.n]
        },
        time: {
            need: (p, me) => p.min * 60 / (me.usual || 45),
            text: p => [`Набери ${minutes(p.min)} чистого времени сборок.`, `Collect ${p.min} minutes of pure solving time.`],
            check: (p, day) => [Math.floor(finite(day).reduce((sum, x) => sum + x.effective, 0) / 60), p.min]
        },
        fast: {
            usual: true,
            need: p => p.n * 2,
            text: p => [`Сделай ${solves(p.n)} ${faster(p.pct)}.`, `Do ${solvesEn(p.n)} ${fasterEn(p.pct)}.`],
            check: (p, day) => [count(day.solves, x => x.effective < day.usual(x) * (1 - p.pct / 100)), p.n],
            goal: (p, usual) => ['<', usual * (1 - p.pct / 100)]
        },
        fastRun: {
            usual: true,
            need: p => p.n * 3,
            text: p => p.slack
                ? [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} подряд не медленнее обычного больше чем на ${p.slack}%.`, `${p.n} solves in a row no more than ${p.slack}% slower than usual.`]
                : [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} подряд быстрее обычного.`, `${p.n} solves in a row faster than usual.`],
            check: (p, day) => [longestRun(day.solves, x => x.effective < day.usual(x) * (1 + (p.slack || 0) / 100)), p.n],
            goal: (p, usual) => ['<', usual * (1 + (p.slack || 0) / 100)]
        },
        average: {
            usual: true,
            need: p => p.size,
            text: p => [`Собери AO${p.size} ${faster(p.pct)}.`, `Get an AO${p.size} ${fasterEn(p.pct)}.`],
            check: (p, day) => yes(fastAverage(day, p.size, p.pct)),
            goal: (p, usual) => [`AO${p.size} <`, usual * (1 - p.pct / 100)]
        },
        averages: {
            usual: true,
            need: p => p.n * 8,
            text: p => [`${p.n} ${plural(p.n, 'раз', 'раза', 'раз')} собери AO5 быстрее обычного. Каждая сборка идёт только в одно среднее.`, `Get an AO5 faster than usual ${p.n} times. Each solve counts for one average only.`],
            check: (p, day) => [perPuzzle(day).reduce((sum, list) => {
                const usual = day.usual(list[0]), values = averages(list, 5);
                for (let i = 0; usual && i < values.length;) {
                    if (values[i] !== null && values[i] < usual) { sum++; i += 5; } else i++;
                }
                return sum;
            }, 0), p.n],
            goal: (p, usual) => ['AO5 <', usual]
        },
        clean: {
            need: p => p.n,
            text: p => [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} подряд без +2 и DNF.`, `${p.n} solves in a row with no +2 or DNF.`],
            check: (p, day) => [longestRun(day.solves, isClean), p.n]
        },
        spread: {
            usual: true,
            need: p => p.size * 2,
            text: p => [`${p.size} сборок подряд, где лучшая и худшая отличаются не больше чем на ${p.pct}% обычного времени.`, `${p.size} solves in a row with the best and the worst no more than ${p.pct}% of your usual time apart.`],
            check: (p, day) => yes(perPuzzle(day).some(list => windows(list, p.size).some(w => spread(w) <= day.usual(w[0]) * p.pct / 100))),
            goal: (p, usual) => ['±', usual * p.pct / 100]
        },
        near: {
            usual: true,
            need: p => p.n * 2,
            text: p => [`Сделай ${solves(p.n)} почти как обычно: отклонение до ${p.pct}%.`, `Do ${solvesEn(p.n)} close to your usual time: within ${p.pct}%.`],
            check: (p, day) => [count(day.solves, x => Math.abs(x.effective - day.usual(x)) <= day.usual(x) * p.pct / 100), p.n],
            goal: (p, usual) => ['–', usual * (1 - p.pct / 100), usual * (1 + p.pct / 100)]
        },
        nearRun: {
            usual: true,
            need: p => p.n * 3,
            text: p => [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} подряд с отклонением до ${p.pct}% от обычного времени.`, `${p.n} solves in a row within ${p.pct}% of your usual time.`],
            check: (p, day) => [longestRun(day.solves, x => Math.abs(x.effective - day.usual(x)) <= day.usual(x) * p.pct / 100), p.n],
            goal: (p, usual) => ['–', usual * (1 - p.pct / 100), usual * (1 + p.pct / 100)]
        },
        twins: {
            usual: true,
            need: p => p.n * 6,
            text: p => [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} подряд почти с одинаковым временем: разница до ${p.pct}%.`, `${p.n} solves in a row with almost the same time: within ${p.pct}%.`],
            check: (p, day) => yes(perPuzzle(day).some(list => windows(list, p.n).some(w => spread(w) <= day.usual(w[0]) * p.pct / 100))),
            goal: (p, usual) => ['±', usual * p.pct / 100]
        },
        ladder: {
            need: p => p.n * 4,
            text: p => [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} одной головоломки подряд, каждая быстрее предыдущей.`, `${p.n} solves of one puzzle in a row, each faster than the one before.`],
            check: (p, day) => [bestOf(perPuzzle(day).map(list => chain(list, (x, before) => x.effective < before.effective))), p.n]
        },
        sprint: {
            need: p => p.n,
            fits: (p, me) => p.n * ((me.usual || 45) + 12) / 60 <= p.min * 0.85,
            text: p => [`Сделай ${solves(p.n)} за любые ${minutes(p.min)}.`, `Do ${solvesEn(p.n)} within any ${p.min} minutes.`],
            check: (p, day) => {
                let start = 0, best = 0;
                day.solves.forEach((x, i) => {
                    while (x.timestamp - day.solves[start].timestamp > p.min * 60000) start++;
                    best = Math.max(best, i - start + 1);
                });
                return [best, p.n];
            }
        },
        rhythm: {
            need: p => p.n,
            fits: (p, me) => (me.usual || 45) <= p.gap * 30,
            text: p => [`${p.n} ${plural(p.n, 'сборка', 'сборки', 'сборок')} без долгих пауз: между соседними не больше ${minutesIn(p.gap)}.`, `${p.n} solves without long breaks: no more than ${p.gap} minutes between them.`],
            check: (p, day) => [chain(day.solves, (x, before) => x.timestamp - before.timestamp <= p.gap * 60000), p.n]
        },
        hours: {
            need: p => p.n,
            fits: (p, me) => Math.max(me.hour, p.from) + p.n * me.effort / 3600 + 1 <= p.to,
            text: p => [`Сделай ${solves(p.n)} с ${hour(p.from)} до ${hour(p.to)}.`, `Do ${solvesEn(p.n)} between ${hour(p.from)} and ${hour(p.to)}.`],
            check: (p, day) => [count(day.solves, x => hourOf(x) >= p.from && hourOf(x) < p.to), p.n]
        },
        visits: {
            need: p => p.k * p.n,
            fits: (p, me) => me.hour + p.k + 1 <= 24,
            text: p => [`Собирай в разное время: нужно ${p.k} ${plural(p.k, 'час', 'часа', 'часов')} дня, где есть хотя бы ${solves(p.n)}.`, `Solve in ${p.k} different hours of the day, at least ${solvesEn(p.n)} in each.`],
            check: (p, day) => {
                const hours = {};
                day.solves.forEach(x => { hours[hourOf(x)] = (hours[hourOf(x)] || 0) + 1; });
                return [Object.values(hours).filter(n => n >= p.n).length, p.k];
            }
        },
        comeback: {
            usual: true,
            need: () => 15,
            fits: (p, me) => me.hour + p.min / 60 + 1.5 <= 24,
            text: p => [`Сделай перерыв от ${minutesIn(p.min)}, вернись и собери AO5 ${faster(p.pct)}.`, `Take a break of at least ${p.min} minutes, come back and get an AO5 ${fasterEn(p.pct)}.`],
            check: (p, day) => yes(perPuzzle(day).some(list => averages(list, 5).some((value, i) =>
                value !== null && value < day.usual(list[0]) * (1 - p.pct / 100)
                // the break is anywhere earlier today
                && day.solves.some((x, k) => k && x.timestamp <= list[i].timestamp && x.timestamp - day.solves[k - 1].timestamp >= p.min * 60000)))),
            goal: (p, usual) => ['AO5 <', usual * (1 - p.pct / 100)]
        },
        bounce: {
            usual: true,
            need: p => p.n * 7,
            text: p => [`После неудачной сборки (медленнее обычного на 10%) сразу собери быстрее обычного${times(p.n)}.`, `After a bad solve (10% slower than usual) do the next one faster than usual${timesEn(p.n)}.`],
            check: (p, day) => [count(day.solves, (x, i) => i && x.effective < day.usual(x) && day.solves[i - 1].effective > day.usual(day.solves[i - 1]) * 1.1), p.n],
            goal: (p, usual) => ['<', usual]
        },
        finish: {
            need: p => p.n,
            text: p => [`Сделай от ${p.n} сборок одной головоломки так, чтобы последние ${p.size} были в среднем лучше первых ${p.size}.`, `Do at least ${p.n} solves of one puzzle with the last ${p.size} better on average than the first ${p.size}.`],
            check: (p, day) => {
                const longest = perPuzzle(day).reduce((best, list) => list.length > best.length ? list : best, []);
                const average = list => CubeStats.average(list.map(x => x.effective));
                const better = perPuzzle(day).some(list => {
                    if (list.length < p.n) return false;
                    const last = average(list.slice(-p.size)), first = average(list.slice(0, p.size));
                    return last !== null && (first === null || last < first);
                });
                return [better ? p.n : Math.min(longest.length, p.n - 1), p.n];
            }
        },
        progress: {
            need: p => p.k * 8,
            text: p => [`${p.k} пятёрки сборок подряд, каждая в среднем быстрее предыдущей.`, `${p.k} groups of five solves in a row, each faster on average than the one before.`],
            check: (p, day) => yes(perPuzzle(day).some(list => {
                const values = averages(list, 5);
                return values.some((value, i) => {
                    for (let k = 0; k < p.k; k++) {
                        const here = values[i + k * 5];
                        if (here === undefined || here === null || (k && here >= values[i + (k - 1) * 5])) return false;
                    }
                    return true;
                });
            }))
        },
        dayAverage: {
            usual: true,
            need: p => p.n,
            text: p => [`Сделай от ${p.n} сборок одной головоломки со средним за день ${faster(p.pct)}.`, `Do at least ${p.n} solves of one puzzle with a day average ${fasterEn(p.pct)}.`],
            check: (p, day) => {
                const longest = bestOf(perPuzzle(day).map(list => list.length));
                const done = perPuzzle(day).some(list => {
                    const average = list.length >= p.n ? CubeStats.average(list.map(x => x.effective)) : null;
                    return average !== null && average < day.usual(list[0]) * (1 - p.pct / 100);
                });
                return [done ? p.n : Math.min(longest, p.n - 1), p.n];
            },
            goal: (p, usual) => ['<', usual * (1 - p.pct / 100)]
        },
        lastDigit: {
            need: p => p.n * 9,
            text: p => [`Поймай ${solves(p.n)}, где последняя цифра времени ${p.d}.`, `Catch ${solvesEn(p.n)} with a time ending in ${p.d}.`],
            check: (p, day) => [count(finite(day), x => hundredths(x) % 10 === p.d), p.n]
        },
        doubles: {
            need: p => p.n * 9,
            text: p => [`Поймай ${solves(p.n)} с одинаковыми цифрами после точки: .00, .11, .22 и так далее.`, `Catch ${solvesEn(p.n)} with equal digits after the point: .00, .11, .22 and so on.`],
            check: (p, day) => [count(finite(day), x => hundredths(x) % 100 % 11 === 0), p.n]
        },
        mirror: {
            need: p => p.n * 9,
            // 9.89 comes up once in ten solves, 12.21 once in a hundred
            fits: (p, me) => !!me.usual && (p.long ? me.usual > 12 && me.usual < 40 : me.usual < 9),
            text: p => [`Поймай ${solves(p.n)}, где время читается одинаково в обе стороны, например 12.21 или 9.89.`, `Catch ${solvesEn(p.n)} with a time that reads the same both ways, like 12.21 or 9.89.`],
            check: (p, day) => [count(finite(day), x => { const text = String(hundredths(x)); return text.length > 2 && text === [...text].reverse().join(''); }), p.n]
        },
        sameTime: {
            usual: true,
            need: p => p.n * 22,
            fits: (p, me) => me.usual < 35,
            text: p => [p.n === 1 ? 'Собери за день два одинаковых времени до сотых.' : `Собери за день ${p.n} пары одинаковых результатов до сотых.`, p.n === 1 ? 'Get two equal times today, down to the hundredth.' : `Get ${p.n} pairs of equal times today, down to the hundredth.`],
            check: (p, day) => {
                const seen = {};
                finite(day).forEach(x => { seen[hundredths(x)] = (seen[hundredths(x)] || 0) + 1; });
                return [Object.values(seen).reduce((sum, n) => sum + Math.floor(n / 2), 0), p.n];
            }
        },
        sameSecond: {
            usual: true,
            need: p => p.n * 4,
            fits: (p, me) => me.usual < 35,
            text: p => [`Собери ${p.n} ${plural(p.n, 'результат', 'результата', 'результатов')} с одинаковым числом секунд, например ${p.n} ${plural(p.n, 'раз', 'раза', 'раз')} по 15 с чем-то.`, `Get ${p.n} results with the same number of whole seconds, for example fifteen-something.`],
            check: (p, day) => {
                const seen = {};
                finite(day).forEach(x => { const second = Math.floor(x.effective + 1e-6); seen[second] = (seen[second] || 0) + 1; });
                return [bestOf(Object.values(seen)), p.n];
            }
        },
        track: {
            usual: true,
            need: p => p.k * 5,
            fits: (p, me) => me.usual >= p.k * 2 && me.usual < 60,
            text: p => [`Собери дорожку из ${p.k} соседних секунд в любом порядке, например 14, 15, 16 и дальше.`, `Collect ${p.k} neighbouring whole seconds in any order, like 14, 15, 16 and so on.`],
            check: (p, day) => {
                const seconds = [...new Set(finite(day).map(x => Math.floor(x.effective + 1e-6)))].sort((a, b) => a - b);
                return [chain(seconds, (x, before) => x === before + 1), p.k];
            }
        },
        pb: {
            records: 30,
            need: () => 40,
            text: () => ['Побей личный рекорд одной сборки в любой головоломке.', 'Beat your single record in any puzzle.'],
            check: (p, day) => yes(finite(day).some(x => day.person.puzzles[x.discipline]?.pb && hundredths(x) < Math.round(day.person.puzzles[x.discipline].pb * 100))),
            goal: (p, usual, puzzle) => puzzle.pb ? ['<', puzzle.pb] : null
        },
        nearPb: {
            records: 50,
            need: p => p.n * 15,
            text: p => [`Сделай ${solves(p.n)}, ${p.n === 1 ? 'которой' : 'которым'} до личного рекорда не хватит максимум ${p.pct}%.`, `Do ${solvesEn(p.n)} within ${p.pct}% of your single record.`],
            check: (p, day) => [count(day.solves, x => { const pb = day.person.puzzles[x.discipline]?.pb; return pb && x.effective <= pb * (1 + p.pct / 100); }), p.n],
            goal: (p, usual, puzzle) => puzzle.pb ? ['<', puzzle.pb * (1 + p.pct / 100)] : null
        },
        bestAverage: {
            records: 40,
            need: p => p.size * 4,
            text: p => p.pct
                ? [`Собери AO${p.size}, которому до твоего лучшего не хватит максимум ${p.pct}%.`, `Get an AO${p.size} within ${p.pct}% of your best one.`]
                : [`Побей свой лучший AO${p.size} в любой головоломке.`, `Beat your best AO${p.size} in any puzzle.`],
            check: (p, day) => yes(perPuzzle(day).some(list => {
                const best = day.person.puzzles[list[0].discipline]?.[`ao${p.size}`];
                return best && averages(list, p.size).some(value => value !== null && value < best * (1 + (p.pct || 0) / 100) - 1e-9);
            })),
            goal: (p, usual, puzzle) => puzzle[`ao${p.size}`] ? [`AO${p.size} <`, puzzle[`ao${p.size}`] * (1 + (p.pct || 0) / 100)] : null
        },
        norm: {
            need: (p, me) => Math.ceil(me.perDay * p.by),
            fits: (p, me) => me.perDay >= 8,
            text: p => [p.by === 1 ? 'Сделай свою обычную дневную норму сборок.' : `Сделай в ${String(p.by).replace('.', ',')} раза больше сборок, чем обычно за день.`, p.by === 1 ? 'Do your usual daily number of solves.' : `Do ${p.by} times your usual daily number of solves.`],
            check: (p, day) => [day.solves.length, Math.ceil(day.person.perDay * p.by)]
        },
        yesterday: {
            need: (p, me) => me.yesterday * p.by + 1,
            fits: (p, me) => me.yesterday >= 5,
            text: p => [p.by === 1 ? 'Сделай больше сборок, чем вчера.' : `Сделай в ${p.by} раза больше сборок, чем вчера.`, p.by === 1 ? 'Do more solves than yesterday.' : `Do ${p.by} times as many solves as yesterday.`],
            check: (p, day) => [day.solves.length, p.by === 1 ? day.person.yesterday + 1 : day.person.yesterday * p.by]
        },
        weekBest: {
            need: (p, me) => me.weekBest + 1,
            fits: (p, me) => me.weekBest >= 25,
            text: () => ['Сделай больше сборок, чем в любой из последних 7 дней.', 'Do more solves than on any of the last 7 days.'],
            check: (p, day) => [day.solves.length, day.person.weekBest + 1]
        },
        variety: {
            need: p => p.k * p.n,
            fits: (p, me) => me.known.length >= p.k,
            text: p => [`Собери ${p.k} ${plural(p.k, 'разную головоломку', 'разные головоломки', 'разных головоломок')}, каждую хотя бы ${p.n} ${plural(p.n, 'раз', 'раза', 'раз')}.`, `Solve ${p.k} different puzzles at least ${p.n} times each.`],
            check: (p, day) => p.k === 2 || p.n < 5
                ? [perPuzzle(day).filter(list => list.length >= p.n).length, p.k]
                : [perPuzzle(day).map(list => Math.min(list.length, p.n)).sort((a, b) => b - a).slice(0, p.k).reduce((a, b) => a + b, 0), p.k * p.n]
        },
        // One particular puzzle, only for those who solve several
        puzzle: {
            need: (p, me) => (p.n || p.size) * ((me.puzzles[p.puzzle]?.usual || 45) + 15) / me.effort,
            fits: (p, me) => me.known.length >= 2 && me.known.includes(p.puzzle) && (p.n || !!me.puzzles[p.puzzle].usual),
            text: p => p.n
                ? [`Сделай ${solves(p.n)} ${p.puzzle in GENITIVE ? GENITIVE[p.puzzle] : p.puzzle}.`, `Do ${solvesEn(p.n)} of ${PUZZLES[p.puzzle][1]}.`]
                : [`Собери AO${p.size} ${p.puzzle in GENITIVE ? GENITIVE[p.puzzle] : p.puzzle} ${faster(p.pct)}.`, `Get a ${PUZZLES[p.puzzle][1]} AO${p.size} ${fasterEn(p.pct)}.`],
            check: (p, day) => {
                const list = day.solves.filter(x => x.discipline === p.puzzle);
                if (p.n) return [list.length, p.n];
                const usual = day.person.puzzles[p.puzzle]?.usual;
                return yes(usual && averages(list, p.size).some(value => value !== null && value < usual * (1 - p.pct / 100)));
            },
            goal: (p, usual, puzzle, all) => p.size && all[p.puzzle]?.usual ? [`AO${p.size} <`, all[p.puzzle].usual * (1 - p.pct / 100)] : null
        }
    };
    const GENITIVE = { pyraminx: 'пирамидки', megaminx: 'мегаминкса', skewb: 'скьюба' };
    // ── Catalog ──
    // [kind, numbers, Russian name, English name]
    const CATALOG = {
        easy: [
            ['count', { n: 10 }, 'Разминка', 'Warm-Up'],
            ['count', { n: 12 }, 'Лёгкий старт', 'Easy Start'],
            ['count', { n: 15 }, 'Для настроения', 'Just for Fun'],
            ['count', { n: 20 }, 'Двадцатка', 'Twenty'],
            ['count', { n: 25 }, 'Четверть сотни', 'Quarter Hundred'],
            ['count', { n: 4, slow: 1 }, 'Не спеша', 'No Rush'],
            ['count', { n: 6, slow: 1 }, 'Большие дела', 'Big Business'],
            ['time', { min: 3 }, 'Три минуты', 'Three Minutes'],
            ['time', { min: 5 }, 'Пять минут в деле', 'Five Minutes In'],
            ['time', { min: 7 }, 'Семь минут', 'Seven Minutes'],
            ['fast', { n: 3, pct: 0 }, 'Лучше обычного', 'Better Than Usual'],
            ['fast', { n: 5, pct: 0 }, 'Пять быстрых', 'Five Quick Ones'],
            ['fast', { n: 3, pct: 5 }, 'Чуть быстрее', 'A Bit Faster'],
            ['fast', { n: 2, pct: 10 }, 'Два рывка', 'Two Bursts'],
            ['fast', { n: 1, pct: 12 }, 'Один хороший раз', 'One Good One'],
            ['fastRun', { n: 2 }, 'Две подряд', 'Two in a Row'],
            ['fastRun', { n: 3 }, 'Хет-трик', 'Hat-Trick'],
            ['fastRun', { n: 5, slack: 15 }, 'Ровный ход', 'Even Pace'],
            ['average', { size: 5, pct: 0 }, 'Хорошая пятёрка', 'Good Five'],
            ['average', { size: 5, pct: 2 }, 'Пятёрка в плюс', 'Five Up'],
            ['average', { size: 12, pct: 0 }, 'Хорошая дюжина', 'Good Dozen'],
            ['averages', { n: 2 }, 'Две пятёрки', 'Two Fives'],
            ['clean', { n: 8 }, 'Аккуратно', 'Tidy'],
            ['clean', { n: 12 }, 'Чистая дюжина', 'Clean Dozen'],
            ['clean', { n: 15 }, 'Без помарок', 'Spotless'],
            ['clean', { n: 20 }, 'Чистая двадцатка', 'Clean Twenty'],
            ['spread', { size: 5, pct: 30 }, 'Ровная пятёрка', 'Even Five'],
            ['spread', { size: 5, pct: 27 }, 'Держи линию', 'Hold the Line'],
            ['near', { n: 4, pct: 3 }, 'Как всегда', 'As Always'],
            ['near', { n: 6, pct: 5 }, 'В своём ритме', 'Own Rhythm'],
            ['near', { n: 1, pct: 1 }, 'Точно в цель', 'Bullseye'],
            ['nearRun', { n: 3, pct: 10 }, 'Три ровных', 'Three Even'],
            ['nearRun', { n: 4, pct: 15 }, 'Четыре ровных', 'Four Even'],
            ['twins', { n: 2, pct: 2 }, 'Близнецы', 'Twins'],
            ['twins', { n: 2, pct: 3 }, 'Похожая пара', 'Similar Pair'],
            ['twins', { n: 3, pct: 10 }, 'Трое из ларца', 'Three of a Kind'],
            ['ladder', { n: 3 }, 'Три ступеньки', 'Three Steps'],
            ['sprint', { n: 5, min: 5 }, 'Быстрый старт', 'Quick Start'],
            ['sprint', { n: 10, min: 10 }, 'Десять за десять', 'Ten in Ten'],
            ['sprint', { n: 10, min: 15 }, 'Короткий забег', 'Short Run'],
            ['sprint', { n: 15, min: 20 }, 'Перемена', 'Break Time'],
            ['sprint', { n: 20, min: 25 }, 'Одна серия сериала', 'One Episode'],
            ['rhythm', { n: 8, gap: 3 }, 'Не отвлекаться', 'Stay Focused'],
            ['rhythm', { n: 12, gap: 4 }, 'В потоке', 'In the Flow'],
            ['rhythm', { n: 15, gap: 5 }, 'Без телефона', 'Phone Down'],
            ['hours', { from: 5, to: 12, n: 8 }, 'Утренняя зарядка', 'Morning Exercise'],
            ['hours', { from: 12, to: 15, n: 8 }, 'Обед спидкубера', "Speedcuber's Lunch"],
            ['hours', { from: 12, to: 18, n: 12 }, 'Дневная порция', 'Daytime Portion'],
            ['hours', { from: 18, to: 24, n: 10 }, 'Вечерняя разминка', 'Evening Warm-Up'],
            ['visits', { k: 2, n: 5 }, 'Два подхода', 'Two Sets'],
            ['visits', { k: 3, n: 3 }, 'Три захода', 'Three Visits'],
            ['comeback', { min: 20, pct: 0 }, 'Отдохнул и вперёд', 'Rested and Ready'],
            ['bounce', { n: 1 }, 'Реванш', 'Revenge'],
            ['bounce', { n: 2 }, 'Двойной реванш', 'Double Revenge'],
            ['finish', { n: 12, size: 5 }, 'Разогрелся', 'Warmed Up'],
            ['finish', { n: 20, size: 5 }, 'Финиш сильнее', 'Stronger Finish'],
            ['progress', { k: 2 }, 'Шаг вперёд', 'Step Forward'],
            ['dayAverage', { n: 10, pct: -5 }, 'Удачный день', 'Good Day'],
            ['dayAverage', { n: 15, pct: -4 }, 'В хорошей форме', 'In Good Shape'],
            ['doubles', { n: 2 }, 'Дубли', 'Doubles'],
            ['mirror', { n: 2 }, 'Зеркало', 'Mirror'],
            ['sameSecond', { n: 4 }, 'Одна секунда', 'One Second'],
            ['sameSecond', { n: 5 }, 'Любимая секунда', 'Favourite Second'],
            ['track', { k: 3 }, 'Три соседа', 'Three Neighbours'],
            ['track', { k: 4 }, 'Дорожка', 'Track'],
            ['norm', { by: 1 }, 'Дневная норма', 'Daily Quota'],
            ['yesterday', { by: 1 }, 'Лучше, чем вчера', 'Better Than Yesterday'],
            ['variety', { k: 2, n: 3 }, 'Смена обстановки', 'Change of Scene'],
            ['variety', { k: 3, n: 2 }, 'Попробовать всё', 'Try Everything']
        ],
        medium: [
            ['count', { n: 30 }, 'Рабочий день', 'Working Day'],
            ['count', { n: 40 }, 'Сорок сборок', 'Forty Solves'],
            ['count', { n: 50 }, 'Полсотни', 'Half a Hundred'],
            ['count', { n: 60 }, 'Час пик', 'Rush Hour'],
            ['count', { n: 75 }, 'Три четверти', 'Three Quarters'],
            ['count', { n: 10, slow: 1 }, 'Терпение', 'Patience'],
            ['count', { n: 15, slow: 1 }, 'Неспешный марафон', 'Slow Marathon'],
            ['time', { min: 12 }, 'Дюжина минут', 'Dozen Minutes'],
            ['time', { min: 15 }, 'Четверть часа', 'Quarter of an Hour'],
            ['time', { min: 20 }, 'Двадцать минут', 'Twenty Minutes'],
            ['fast', { n: 15, pct: 0 }, 'Быстрая серия', 'Quick Series'],
            ['fast', { n: 10, pct: 5 }, 'Десять в плюс', 'Ten Up'],
            ['fast', { n: 5, pct: 10 }, 'Пять рывков', 'Five Bursts'],
            ['fast', { n: 3, pct: 15 }, 'Три ракеты', 'Three Rockets'],
            ['fast', { n: 20, pct: 0 }, 'Двадцать быстрых', 'Twenty Quick'],
            ['fastRun', { n: 4 }, 'Четыре подряд', 'Four in a Row'],
            ['fastRun', { n: 8, slack: 10 }, 'Без просадок', 'No Slumps'],
            ['fastRun', { n: 12, slack: 15 }, 'Дюжина без срывов', 'Clean Dozen Run'],
            ['average', { size: 5, pct: 5 }, 'Быстрая пятёрка', 'Fast Five'],
            ['average', { size: 5, pct: 7 }, 'Пятёрка с огоньком', 'Five on Fire'],
            ['average', { size: 12, pct: 3 }, 'Быстрая дюжина', 'Fast Dozen'],
            ['average', { size: 50, pct: 0 }, 'Полсотни в темпе', 'Fifty in Tempo'],
            ['averages', { n: 3 }, 'Три пятёрки', 'Three Fives'],
            ['averages', { n: 4 }, 'Четыре пятёрки', 'Four Fives'],
            ['clean', { n: 30 }, 'Чистые руки', 'Clean Hands'],
            ['clean', { n: 40 }, 'Аккуратист', 'Neat Freak'],
            ['clean', { n: 50 }, 'Чистый лист', 'Clean Slate'],
            ['spread', { size: 5, pct: 20 }, 'Стабильная пятёрка', 'Stable Five'],
            ['spread', { size: 12, pct: 38 }, 'Ровная дюжина', 'Even Dozen'],
            ['spread', { size: 5, pct: 17 }, 'Почти метроном', 'Almost a Metronome'],
            ['near', { n: 10, pct: 3 }, 'Золотая середина', 'Golden Mean'],
            ['near', { n: 3, pct: 1 }, 'Снайпер', 'Sniper'],
            ['near', { n: 15, pct: 5 }, 'Верен себе', 'True to Yourself'],
            ['nearRun', { n: 5, pct: 10 }, 'Пять ровных', 'Five Even'],
            ['nearRun', { n: 7, pct: 15 }, 'Ровная неделя', 'Even Week'],
            ['twins', { n: 2, pct: 1 }, 'Почти копия', 'Almost a Copy'],
            ['twins', { n: 3, pct: 6 }, 'Тройняшки', 'Triplets'],
            ['twins', { n: 4, pct: 12 }, 'Квартет', 'Quartet'],
            ['ladder', { n: 4 }, 'Четыре ступеньки', 'Four Steps'],
            ['sprint', { n: 25, min: 20 }, 'Рывок', 'Dash'],
            ['sprint', { n: 30, min: 30 }, 'Плотные полчаса', 'Dense Half Hour'],
            ['sprint', { n: 40, min: 45 }, 'Урок сборок', 'Solving Lesson'],
            ['sprint', { n: 50, min: 60 }, 'Часовой забег', 'Hour Run'],
            ['rhythm', { n: 25, gap: 3 }, 'Глубокий поток', 'Deep Flow'],
            ['rhythm', { n: 30, gap: 4 }, 'Полное погружение', 'Full Immersion'],
            ['rhythm', { n: 40, gap: 5 }, 'Не вставая', 'Without Getting Up'],
            ['hours', { from: 5, to: 12, n: 30 }, 'Утренний разгон', 'Morning Boost'],
            ['hours', { from: 12, to: 18, n: 40 }, 'Дневная смена', 'Day Shift'],
            ['hours', { from: 18, to: 24, n: 40 }, 'Вечерняя смена', 'Evening Shift'],
            ['hours', { from: 15, to: 18, n: 30 }, 'После уроков', 'After School'],
            ['visits', { k: 3, n: 10 }, 'Три подхода', 'Three Sets'],
            ['visits', { k: 4, n: 8 }, 'Четыре подхода', 'Four Sets'],
            ['comeback', { min: 60, pct: 3 }, 'Свежая голова', 'Fresh Mind'],
            ['comeback', { min: 120, pct: 0 }, 'Второе дыхание', 'Second Wind'],
            ['bounce', { n: 4 }, 'Не сдаваться', 'Never Give Up'],
            ['bounce', { n: 5 }, 'Характер', 'Character'],
            ['finish', { n: 36, size: 12 }, 'Финальный рывок', 'Final Push'],
            ['finish', { n: 50, size: 12 }, 'К вечеру быстрее', 'Faster by Evening'],
            ['progress', { k: 3 }, 'Три шага вперёд', 'Three Steps Forward'],
            ['dayAverage', { n: 30, pct: 0 }, 'Стандарт дня', 'Daily Standard'],
            ['dayAverage', { n: 40, pct: 0 }, 'Уверенный день', 'Confident Day'],
            ['doubles', { n: 5 }, 'Охота на дубли', 'Doubles Hunt'],
            ['mirror', { n: 5 }, 'Зазеркалье', 'Looking Glass'],
            ['sameTime', { n: 1 }, 'Дежавю', 'Déjà Vu'],
            ['sameSecond', { n: 8 }, 'Застрял во времени', 'Stuck in Time'],
            ['sameSecond', { n: 10 }, 'Секунда в секунду', 'Second to Second'],
            ['track', { k: 6 }, 'Длинная дорожка', 'Long Track'],
            ['nearPb', { n: 1, pct: 15 }, 'Рядом с рекордом', 'Near the Record'],
            ['nearPb', { n: 3, pct: 25 }, 'В тени рекорда', "In the Record's Shadow"],
            ['bestAverage', { size: 5, pct: 12 }, 'Почти лучшая пятёрка', 'Almost the Best Five'],
            ['bestAverage', { size: 12, pct: 8 }, 'Почти лучшая дюжина', 'Almost the Best Dozen'],
            ['norm', { by: 1.5 }, 'План перевыполнен', 'Over the Plan'],
            ['yesterday', { by: 1 }, 'Обогнать вчера', 'Overtake Yesterday'],
            ['variety', { k: 2, n: 15 }, 'Два фронта', 'Two Fronts'],
            ['variety', { k: 3, n: 8 }, 'Разносторонность', 'Versatility']
        ],
        hard: [
            ['count', { n: 100 }, 'Сотня', 'One Hundred'],
            ['count', { n: 120 }, 'Сотня с хвостиком', 'Hundred and Then Some'],
            ['count', { n: 150 }, 'Полторы сотни', 'Hundred and Fifty'],
            ['count', { n: 200 }, 'Двести за день', 'Two Hundred'],
            ['count', { n: 25, slow: 1 }, 'Тяжёлая работа', 'Hard Labour'],
            ['time', { min: 30 }, 'Полчаса чистыми', 'Half an Hour Net'],
            ['time', { min: 40 }, 'Сорок минут', 'Forty Minutes'],
            ['time', { min: 50 }, 'Почти час', 'Almost an Hour'],
            ['fast', { n: 30, pct: 0 }, 'Тридцать быстрых', 'Thirty Quick'],
            ['fast', { n: 20, pct: 5 }, 'Высокий темп', 'High Tempo'],
            ['fast', { n: 10, pct: 10 }, 'Десять рывков', 'Ten Bursts'],
            ['fast', { n: 5, pct: 15 }, 'Пять ракет', 'Five Rockets'],
            ['fast', { n: 3, pct: 20 }, 'На пределе', 'At the Limit'],
            ['fast', { n: 1, pct: 25 }, 'Вспышка', 'Flash'],
            ['fastRun', { n: 5 }, 'Пять подряд', 'Five in a Row'],
            ['fastRun', { n: 10, slack: 10 }, 'Железная десятка', 'Iron Ten'],
            ['fastRun', { n: 15, slack: 12 }, 'Держать высоту', 'Hold the Height'],
            ['fastRun', { n: 20, slack: 15 }, 'Двадцать без срывов', 'Twenty Without a Slip'],
            ['average', { size: 5, pct: 10 }, 'Пятёрка мечты', 'Dream Five'],
            ['average', { size: 5, pct: 12 }, 'Пик формы', 'Peak Form'],
            ['average', { size: 12, pct: 6 }, 'Дюжина мечты', 'Dream Dozen'],
            ['average', { size: 50, pct: 2 }, 'Полсотни на скорости', 'Fifty at Speed'],
            ['average', { size: 100, pct: 0 }, 'Сотня в темпе', 'Hundred in Tempo'],
            ['averages', { n: 6 }, 'Шесть пятёрок', 'Six Fives'],
            ['averages', { n: 8 }, 'Отличник', "Straight A's"],
            ['clean', { n: 75 }, 'Стерильно', 'Sterile'],
            ['clean', { n: 100 }, 'Безупречная сотня', 'Flawless Hundred'],
            ['clean', { n: 90 }, 'Ни одного срыва', 'Not One Slip'],
            ['spread', { size: 5, pct: 12 }, 'Метроном', 'Metronome'],
            ['spread', { size: 12, pct: 28 }, 'Робот', 'Robot'],
            ['spread', { size: 12, pct: 30 }, 'Как по линейке', 'By the Ruler'],
            ['near', { n: 20, pct: 3 }, 'Эталон', 'The Standard'],
            ['near', { n: 6, pct: 1 }, 'Снайперская серия', 'Sniper Series'],
            ['near', { n: 40, pct: 5 }, 'Швейцарские часы', 'Swiss Watch'],
            ['nearRun', { n: 6, pct: 10 }, 'Стальные нервы', 'Nerves of Steel'],
            ['nearRun', { n: 10, pct: 15 }, 'Ровная десятка', 'Even Ten'],
            ['twins', { n: 3, pct: 3 }, 'Три копии', 'Three Copies'],
            ['twins', { n: 4, pct: 7 }, 'Четыре копии', 'Four Copies'],
            ['ladder', { n: 5 }, 'Лестница вверх', 'Stairway Up'],
            ['sprint', { n: 40, min: 20 }, 'Турбо', 'Turbo'],
            ['sprint', { n: 60, min: 45 }, 'Конвейер', 'Assembly Line'],
            ['sprint', { n: 75, min: 60 }, 'Часовой спринт', 'Hourly Sprint'],
            ['sprint', { n: 100, min: 90 }, 'Темп сотни', 'Hundred Pace'],
            ['sprint', { n: 120, min: 120 }, 'Два часа огня', 'Two Hours of Fire'],
            ['rhythm', { n: 50, gap: 2 }, 'Без передышки', 'No Breather'],
            ['rhythm', { n: 60, gap: 3 }, 'Ритм без пауз', 'Unbroken Rhythm'],
            ['rhythm', { n: 80, gap: 4 }, 'Вечный двигатель', 'Perpetual Motion'],
            ['hours', { from: 5, to: 12, n: 75 }, 'Ранняя пташка', 'Early Bird'],
            ['hours', { from: 12, to: 18, n: 90 }, 'Полный рабочий день', 'Full Working Day'],
            ['hours', { from: 18, to: 24, n: 100 }, 'Вечерний марафон', 'Evening Marathon'],
            ['visits', { k: 5, n: 10 }, 'Пять подходов', 'Five Sets'],
            ['visits', { k: 6, n: 12 }, 'Весь день с кубом', 'All Day With a Cube'],
            ['comeback', { min: 60, pct: 8 }, 'Мощное возвращение', 'Mighty Comeback'],
            ['comeback', { min: 180, pct: 6 }, 'Контроль нервов', 'Nerve Control'],
            ['bounce', { n: 9 }, 'Несгибаемый', 'Unbending'],
            ['bounce', { n: 11 }, 'Феникс', 'Phoenix'],
            ['finish', { n: 80, size: 12 }, 'Сила воли', 'Willpower'],
            ['finish', { n: 100, size: 25 }, 'Только вперёд', 'Only Forward'],
            ['progress', { k: 4 }, 'По нарастающей', 'Building Up'],
            ['dayAverage', { n: 75, pct: 0 }, 'Большой день', 'Big Day'],
            ['dayAverage', { n: 50, pct: 1 }, 'День роста', 'Growth Day'],
            ['dayAverage', { n: 30, pct: 2 }, 'День прорыва', 'Breakthrough Day'],
            ['doubles', { n: 10 }, 'Мастер дублей', 'Doubles Master'],
            ['mirror', { n: 10 }, 'Зеркальный зал', 'Hall of Mirrors'],
            ['mirror', { n: 1, long: 1 }, 'Редкое зеркало', 'Rare Mirror'],
            ['sameTime', { n: 3 }, 'Тройное дежавю', 'Triple Déjà Vu'],
            ['sameSecond', { n: 18 }, 'Хозяин секунды', 'Master of the Second'],
            ['sameSecond', { n: 22 }, 'Временная петля', 'Time Loop'],
            ['track', { k: 8 }, 'Стрит', 'Straight'],
            ['pb', {}, 'Новый рекорд', 'New Record'],
            ['nearPb', { n: 1, pct: 7 }, 'Дыхание рекорда', 'Breath of the Record'],
            ['nearPb', { n: 3, pct: 15 }, 'Штурм рекорда', 'Storming the Record'],
            ['bestAverage', { size: 5 }, 'Лучшая пятёрка', 'Best Five Ever'],
            ['bestAverage', { size: 12 }, 'Лучшая дюжина', 'Best Dozen Ever'],
            ['bestAverage', { size: 5, pct: 5 }, 'На волосок', 'Within a Hair'],
            ['norm', { by: 2 }, 'Двойная норма', 'Double Quota'],
            ['norm', { by: 3 }, 'Тройная норма', 'Triple Quota'],
            ['yesterday', { by: 2 }, 'Вдвое больше вчерашнего', 'Twice Yesterday'],
            ['weekBest', {}, 'Рекорд недели', 'Record of the Week'],
            ['variety', { k: 3, n: 20 }, 'Троеборье', 'Triathlon'],
            ['variety', { k: 4, n: 12 }, 'Четырёхборье', 'Tetrathlon'],
            ['variety', { k: 5, n: 5 }, 'Пятиборье', 'Pentathlon']
        ]
    };

    // The same three names for every digit
    const DIGIT_TASKS = [['easy', 2, 'Цифра дня', 'Digit of the Day'], ['medium', 5, 'Охота на цифру', 'Digit Hunt'], ['hard', 11, 'Магия цифры', 'Digit Magic']];
    // Solves for a puzzle of each size: easy, medium, hard
    const PUZZLE_SOLVES = {
        '2x2': [12, 40, 100], '3x3': [12, 40, 100], '4x4': [5, 15, 40], '5x5': [3, 10, 25], '6x6': [2, 6, 15],
        '7x7': [1, 4, 10], pyraminx: [12, 40, 100], megaminx: [3, 10, 25], skewb: [12, 40, 100]
    };

    const TASKS = [];
    const add = (level, kind, params, ru, en) => {
        const [textRu, textEn] = KINDS[kind].text(params);
        TASKS.push({
            id: [kind, level[0], ...Object.values(params)].join('-').replace('.', '_'),
            level, kind, params, reward: REWARDS[level],
            name: { ru, en }, description: { ru: textRu, en: textEn }
        });
    };
    for (const level in CATALOG) CATALOG[level].forEach(task => add(level, ...task));
    for (let d = 0; d < 10; d++) DIGIT_TASKS.forEach(([level, n, ru, en]) => add(level, 'lastDigit', { d, n }, `${ru}: ${d}`, `${en}: ${d}`));
    for (const [puzzle, [ru, en]] of Object.entries(PUZZLES)) {
        const [few, some, many] = PUZZLE_SOLVES[puzzle];
        add('easy', 'puzzle', { puzzle, n: few }, `${ru}: разминка`, `${en}: Warm-Up`);
        add('easy', 'puzzle', { puzzle, size: 5, pct: 0 }, `${ru}: в форме`, `${en}: In Shape`);
        add('medium', 'puzzle', { puzzle, n: some }, `${ru}: тренировка`, `${en}: Practice`);
        add('medium', 'puzzle', { puzzle, size: 5, pct: 6 }, `${ru}: ускорение`, `${en}: Speeding Up`);
        add('hard', 'puzzle', { puzzle, n: many }, `${ru}: марафон`, `${en}: Marathon`);
        add('hard', 'puzzle', { puzzle, size: 5, pct: 11 }, `${ru}: прорыв`, `${en}: Breakthrough`);
        add('hard', 'puzzle', { puzzle, size: 12, pct: 5 }, `${ru}: мастерство`, `${en}: Mastery`);
    }

    // ── Choosing ──

    const minutesFor = (task, me) => KINDS[task.kind].need(task.params, me) * me.effort / 60;

    function isPossible(task, me) {
        const kind = KINDS[task.kind];
        if (kind.usual && !me.usual) return false;
        if (kind.records && !((me.puzzles[me.main]?.count || 0) >= kind.records)) return false;
        if (kind.fits && !kind.fits(task.params, me)) return false;
        return minutesFor(task, me) <= TIME_LIMIT[task.level];
    }

    // person: see ProgressionSystem._person; recent: tasks of the last days
    function choose(person, random, recent = []) {
        const now = new Date(), main = person.puzzles[person.main];
        const me = {
            ...person,
            usual: main?.usual || null,
            effort: (main?.usual || 45) + 15, // a solve with its scramble and inspection
            known: Object.keys(person.puzzles).filter(id => person.puzzles[id].count >= 5),
            hour: now.getHours() + now.getMinutes() / 60
        };
        const pick = list => list[Math.floor(random() * list.length)];
        const chosen = [];
        for (const level of Object.keys(REWARDS)) {
            const usedKinds = chosen.map(task => task.kind);
            const possible = TASKS.filter(task => task.level === level && isPossible(task, me));
            const other = possible.filter(task => !usedKinds.includes(task.kind));
            const fresh = other.filter(task => !recent.includes(task.id));
            const pool = [fresh, other, possible].find(list => list.length)
                || TASKS.filter(task => task.level === level && task.kind === 'count').slice(0, 1);
            // The kind first: otherwise kinds with many variants would come up all the time
            const kind = pick([...new Set(pool.map(task => task.kind))]);
            chosen.push(pick(pool.filter(task => task.kind === kind)));
        }
        return chosen.map(task => task.id);
    }

    const byId = new Map(TASKS.map(task => [task.id, task]));

    window.DAILY_TASKS = {
        list: TASKS,
        get: id => byId.get(id) || null,
        choose,
        isPossible,
        progress(task, solvesToday, person) {
            const day = { solves: solvesToday, person, usual: x => person.puzzles[x.discipline]?.usual || 0 };
            const [current, target] = KINDS[task.kind].check(task.params, day);
            return { done: current >= target, current: Math.min(current, target), target };
        },
        // [sign, seconds] or ['–', from, to], for one puzzle; null if the task has no such number
        goal(task, person, puzzle) {
            const own = person.puzzles[puzzle];
            const result = own?.usual ? KINDS[task.kind].goal?.(task.params, own.usual, own, person.puzzles) : null;
            return result ? { puzzle: task.params.puzzle || puzzle, parts: result } : null;
        }
    };
})();
