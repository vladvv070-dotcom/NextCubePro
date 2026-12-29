/* ============================================================
   Next Cube Pro -- catalog of the timer effects

   Five categories, twelve effects in each, from the simplest to the best:
   the first four are simple, the next four are bright, the last four are
   legendary. How an effect looks is written in fx-<category>.js.
   ============================================================ */
(function () {
    const PRICES = [800, 1200, 1600, 2000, 3000, 4000, 5000, 6000, 8000, 9000, 10000, 12000];
    const TIERS = ['simple', 'bright', 'legendary'];

    const CATEGORIES = [
        {
            id: 'record', icon: 'trophy',
            name: { ru: 'Новый рекорд', en: 'New record' },
            text: { ru: 'Появляется, когда ты побил свой лучший сингл.', en: 'Shown when you beat your best single.' },
            effects: [
                ['confetti', 'Конфетти', 'Confetti', 'Две хлопушки по бокам таймера', 'Two party poppers beside the timer'],
                ['gold-sparks', 'Золотые искры', 'Gold Sparks', 'Сноп золотых искр из цифр', 'A burst of gold sparks from the digits'],
                ['flash', 'Вспышка света', 'Flash of Light', 'Лучи расходятся от времени во все стороны', 'Rays spread from the time in all directions'],
                ['stars', 'Звёздочки', 'Stars', 'Золотые звёзды разлетаются вокруг', 'Gold stars fly around'],
                ['fireworks', 'Залп салюта', 'Fireworks', 'Разноцветные ракеты взрываются над таймером', 'Colourful rockets burst above the timer'],
                ['coin-rain', 'Дождь из монет', 'Coin Rain', 'Монеты падают и отскакивают', 'Coins fall and bounce'],
                ['ribbon', 'Лента рекорда', 'Record Ribbon', 'Красная лента с надписью «Новый рекорд»', 'A red ribbon that says “New record”'],
                ['cube-rain', 'Дождь из кубиков', 'Cube Rain', 'Кубики Рубика сыплются сверху', 'Rubik’s cubes pour down from above'],
                ['supernova', 'Взрыв сверхновой', 'Supernova', 'Звезда взрывается прямо за цифрами', 'A star explodes right behind the digits'],
                ['thunder', 'Удар молнии', 'Lightning Strike', 'Молнии бьют в таймер, по цифрам бежит ток', 'Lightning hits the timer and current runs over the digits'],
                ['dragon', 'Золотой дракон', 'Golden Dragon', 'Дракон облетает таймер и улетает', 'A dragon circles the timer and flies away'],
                ['trophy', 'Кубок чемпиона', 'Champion’s Trophy', 'Кубок поднимается над временем в лучах света', 'A trophy rises over the time in rays of light']
            ]
        },
        {
            id: 'aura', icon: 'sparkle',
            name: { ru: 'Аура таймера', en: 'Timer aura' },
            text: { ru: 'Живёт вокруг цифр, пока ты не собираешь.', en: 'Lives around the digits while you are not solving.' },
            effects: [
                ['soft-glow', 'Мягкое сияние', 'Soft Glow', 'Спокойный синий свет за цифрами', 'A calm blue light behind the digits'],
                ['breath', 'Дыхание', 'Breath', 'Свет и цифры плавно пульсируют', 'The light and the digits pulse gently'],
                ['waves', 'Кольца-волны', 'Ring Waves', 'Кольца расходятся от таймера', 'Rings spread from the timer'],
                ['dust', 'Парящая пыль', 'Floating Dust', 'Золотые пылинки в тёплом свете', 'Golden dust in warm light'],
                ['fire-aura', 'Огненная аура', 'Fire Aura', 'Живое пламя за цифрами', 'Living flames behind the digits'],
                ['ice-fog', 'Ледяной туман', 'Ice Fog', 'Холодный туман и снежинки', 'Cold fog and snowflakes'],
                ['fireflies', 'Светлячки', 'Fireflies', 'Светлячки кружат вокруг времени', 'Fireflies wander around the time'],
                ['orbits', 'Орбиты', 'Orbits', 'Огоньки летают по трём орбитам', 'Lights fly along three orbits'],
                ['black-hole', 'Чёрная дыра', 'Black Hole', 'Раскалённый диск затягивает пыль', 'A glowing disk pulls the dust in'],
                ['storm', 'Электрическая буря', 'Electric Storm', 'Разряды бьют вокруг таймера', 'Discharges strike around the timer'],
                ['aurora', 'Северное сияние', 'Northern Lights', 'Зелёные и фиолетовые занавеси света', 'Green and violet curtains of light'],
                ['galaxy', 'Галактика', 'Galaxy', 'Целая галактика медленно вращается за цифрами', 'A whole galaxy turns slowly behind the digits']
            ]
        },
        {
            id: 'start', icon: 'lightning',
            name: { ru: 'Старт', en: 'Start' },
            text: { ru: 'Срабатывает в момент, когда таймер пошёл.', en: 'Plays at the moment the timer starts.' },
            effects: [
                ['ripple', 'Круг по воде', 'Ripple', 'Круги расходятся под цифрами', 'Circles spread under the digits'],
                ['frame-flash', 'Вспышка рамки', 'Frame Flash', 'Рамка таймера вспыхивает зелёным', 'The frame of the timer flashes green'],
                ['punch', 'Толчок цифр', 'Punch', 'Цифры пружинят, как от удара', 'The digits spring as if hit'],
                ['smoke', 'Лёгкий дымок', 'Light Smoke', 'Дым вылетает из-под таймера', 'Smoke bursts from under the timer'],
                ['shockwave', 'Ударная волна', 'Shockwave', 'Волна света расходится по экрану', 'A wave of light runs over the screen'],
                ['fire-start', 'Огненный старт', 'Fire Start', 'Цифры на миг охватывает пламя', 'Flames cover the digits for a moment'],
                ['grinder', 'Искры из-под цифр', 'Sparks', 'Искры летят, как от точильного камня', 'Sparks fly like from a grinding stone'],
                ['speed-lines', 'Неоновая скорость', 'Neon Speed', 'Неоновые линии проносятся мимо', 'Neon lines rush past'],
                ['hyperspace', 'Гиперпрыжок', 'Hyperspace', 'Звёзды вытягиваются в линии', 'Stars stretch into lines'],
                ['portal', 'Портал', 'Portal', 'Вокруг цифр открывается портал', 'A portal opens around the digits'],
                ['crack', 'Разлом экрана', 'Screen Crack', 'Экран трескается, осколки падают', 'The screen cracks and pieces fall'],
                ['rocket', 'Запуск ракеты', 'Rocket Launch', 'Ракета взлетает рядом с таймером', 'A rocket takes off beside the timer']
            ]
        },
        {
            id: 'finish', icon: 'check-circle',
            name: { ru: 'Финиш', en: 'Finish' },
            text: { ru: 'Короткий эффект после каждой сборки.', en: 'A short effect after every solve.' },
            effects: [
                ['time-stamp', 'Штамп времени', 'Time Stamp', 'Результат ставится как печать', 'The result lands like a stamp'],
                ['shine', 'Блеск', 'Shine', 'Блик пробегает по цифрам', 'A gleam runs over the digits'],
                ['light-wave', 'Волна света', 'Wave of Light', 'Синяя волна проходит через таймер', 'A blue wave goes through the timer'],
                ['bubbles', 'Пузырьки', 'Bubbles', 'Мыльные пузыри поднимаются вверх', 'Soap bubbles float up'],
                ['assemble', 'Сборка из частиц', 'Assembly', 'Время собирается из сотен частиц', 'The time is put together from hundreds of particles'],
                ['paint', 'Брызги краски', 'Paint Splash', 'Яркие кляксы вокруг результата', 'Bright blots around the result'],
                ['glass', 'Стеклянные осколки', 'Broken Glass', 'Стекло перед цифрами разлетается', 'The glass in front of the digits shatters'],
                ['glitch', 'Глитч', 'Glitch', 'Цифровая помеха на миг ломает время', 'A digital error breaks the time for a moment'],
                ['time-freeze', 'Заморозка времени', 'Time Freeze', 'Часы останавливаются, цифры покрывает лёд', 'The clock stops and ice covers the digits'],
                ['meteor', 'Метеорит', 'Meteor', 'Метеорит врезается в результат', 'A meteor crashes into the result'],
                ['cube-solve', 'Собранный кубик', 'Solved Cube', 'Кубик собирается за таймером', 'A cube solves itself behind the timer'],
                ['hologram', 'Взрыв голограммы', 'Hologram Burst', 'Голограмма времени разлетается', 'A hologram of the time bursts apart']
            ]
        },
        {
            id: 'background', icon: 'image',
            name: { ru: 'Фон сборки', en: 'Solve background' },
            text: { ru: 'Показывается за таймером, пока идёт сборка.', en: 'Shown behind the timer while you are solving.' },
            effects: [
                ['calm-gradient', 'Медленный градиент', 'Slow Gradient', 'Цвета плавно перетекают', 'Colours flow slowly'],
                ['floating-dots', 'Плавающие точки', 'Floating Dots', 'Мягкие огоньки поднимаются вверх', 'Soft lights float up'],
                ['quiet-rain', 'Тихий дождь', 'Quiet Rain', 'Капли и круги на воде', 'Drops and circles on the water'],
                ['soft-waves', 'Мягкие волны', 'Soft Waves', 'Синие волны внизу экрана', 'Blue waves at the bottom of the screen'],
                ['starry-sky', 'Звёздное небо', 'Starry Sky', 'Звёзды мерцают, иногда падает комета', 'Stars twinkle, sometimes one falls'],
                ['snowfall', 'Снегопад', 'Snowfall', 'Спокойный крупный снег', 'Calm heavy snow'],
                ['matrix', 'Матрица', 'Matrix', 'Зелёные символы падают сверху', 'Green symbols fall from above'],
                ['neon-grid', 'Неоновая сетка', 'Neon Grid', 'Дорога к закату в стиле 80-х', 'A road to the sunset in the style of the 80s'],
                ['space-flight', 'Полёт сквозь космос', 'Space Flight', 'Звёзды летят навстречу', 'Stars fly towards you'],
                ['plasma', 'Живая плазма', 'Living Plasma', 'Плазма переливается и течёт', 'Plasma shimmers and flows'],
                ['light-ocean', 'Океан света', 'Ocean of Light', 'Солнечные блики под водой', 'Sunlight under the water'],
                ['cube-tunnel', 'Туннель из кубиков', 'Cube Tunnel', 'Полёт внутри огромного кубика', 'A flight inside a huge cube']
            ]
        }
    ];

    window.EFFECT_CATALOG = {
        tiers: [
            { id: 'simple', name: { ru: 'Простые', en: 'Simple' } },
            { id: 'bright', name: { ru: 'Яркие', en: 'Bright' } },
            { id: 'legendary', name: { ru: 'Легендарные', en: 'Legendary' } }
        ],
        categories: CATEGORIES.map(category => ({
            ...category,
            effects: category.effects.map(([id, ru, en, textRu, textEn], index) => ({
                id, category: category.id, tier: TIERS[Math.floor(index / 4)], price: PRICES[index],
                name: { ru, en }, text: { ru: textRu, en: textEn }
            }))
        }))
    };
})();
