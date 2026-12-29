/* Timer skin catalog. `paint` says how a skin is drawn, see timer-skin-effects.js. */
(function () {
    // Full address: a relative one would be looked for next to the stylesheet
    const skinImage = file => new URL(`images/skins/${file}`, document.baseURI).href;

    const tiers = [
        { id: 'basic', order: 1, name: { ru: 'Базовые', en: 'Basic' }, minPrice: 100, maxPrice: 1000 },
        { id: 'textures', order: 2, name: { ru: 'Текстуры', en: 'Textures' }, minPrice: 1001, maxPrice: 2500 },
        { id: 'animated', order: 3, name: { ru: 'Анимированные', en: 'Animated' }, minPrice: 2501, maxPrice: 5000 },
        { id: 'advanced', order: 4, name: { ru: 'Продвинутые', en: 'Advanced' }, minPrice: 5001, maxPrice: 8000 },
        { id: 'legendary', order: 5, name: { ru: 'Легендарные', en: 'Legendary' }, minPrice: 8001, maxPrice: 10000 }
    ];

    const skins = [
        {
            id: 'custom-gradient',
            paint: 'clip',
            tier: 'basic',
            price: 1000,
            name: { ru: 'Мой градиент', en: 'My Gradient' },
            description: { ru: 'Выбери три цвета и направление. После покупки менять их можно сколько угодно и бесплатно.', en: 'Choose three colors and a direction. Once bought, change them as often as you like for free.' }
        },
        {
            id: 'soft-cyan-pulse',
            paint: 'glow',
            tier: 'basic',
            price: 800,
            name: { ru: 'Голубой импульс', en: 'Soft Cyan Pulse' },
            description: {
                ru: 'Мягкое голубое свечение медленно усиливается и затихает на цифрах таймера.',
                en: 'A soft cyan glow slowly brightens and fades on the timer digits.'
            }
        },
        {
            id: 'neon-sign',
            paint: 'chars',
            tier: 'animated',
            price: 3000,
            name: { ru: 'Неоновая вывеска', en: 'Neon Sign' },
            description: {
                ru: 'Розовое неоновое свечение и мерцание цифр в стиле вывески.',
                en: 'Pink neon glow and sign-like flicker on the timer digits.'
            }
        },
        {
            id: 'blazing-glow',
            paint: 'glow',
            tier: 'animated',
            price: 3200,
            name: { ru: 'Пылающее свечение', en: 'Blazing Glow' },
            description: {
                ru: 'Цифры мерцают тёплым красно-оранжевым и жёлтым свечением, как раскалённый огонь.',
                en: 'The digits flicker with a warm red, orange, and yellow glow like blazing fire.'
            }
        },
        {
            id: 'linear-shine',
            paint: 'clip',
            tier: 'animated',
            price: 2600,
            name: { ru: 'Сияющий блик', en: 'Linear Shine' },
            description: {
                ru: 'Светлый градиентный блик непрерывно проходит по цифрам таймера.',
                en: 'A bright gradient highlight continuously sweeps across the timer digits.'
            }
        },
        {
            id: 'spectrum-glow',
            paint: 'clip',
            tier: 'advanced',
            price: 6500,
            name: { ru: 'Спектральное свечение', en: 'Spectrum Glow' },
            description: {
                ru: 'Переливающийся цветовой градиент с SVG-размытием и насыщенным свечением вокруг цифр.',
                en: 'A shifting color gradient with SVG blur and saturated glow around the digits.'
            }
        },
        {
            id: 'flowing-gradient',
            paint: 'clip',
            tier: 'animated',
            price: 3500,
            name: { ru: 'Живой градиент', en: 'Flowing Gradient' },
            description: {
                ru: 'Бесшовный градиент медленно проходит сквозь цифры таймера.',
                en: 'A seamless gradient slowly flows through the timer digits.'
            }
        },
        {
            id: 'shimmering-neon',
            paint: 'clip',
            tier: 'animated',
            price: 4400,
            name: { ru: 'Мерцающий неон', en: 'Shimmering Neon' },
            description: {
                ru: 'Неоновый градиент с движущимся бликом и мягким световым ореолом внутри цифр.',
                en: 'A neon gradient with a moving shimmer and soft glow inside the digits.'
            }
        },
        {
            id: 'corgo-bounce',
            paint: 'chars',
            tier: 'advanced',
            price: 7500,
            name: { ru: 'Хроматический отскок', en: 'Chromatic Bounce' },
            description: {
                ru: 'Цифры подпрыгивают по очереди; градиент и контрастные цветные тени создают многослойный эффект.',
                en: 'Digits bounce in sequence, with a gradient and offset color shadows creating a layered effect.'
            }
        },
        {
            id: 'holographic-foil',
            paint: 'clip',
            tier: 'advanced',
            price: 7800,
            name: { ru: 'Голографическая фольга', en: 'Holographic Foil' },
            description: {
                ru: 'Радужные голографические полосы и мягкий блик, следующий за курсором.',
                en: 'Rainbow holographic bands with a soft highlight that follows the pointer.'
            }
        },
        {
            id: 'fluid-gradient',
            paint: 'gl',
            tier: 'advanced',
            price: 8000,
            name: { ru: 'Жидкий градиент', en: 'Fluid Gradient' },
            description: {
                ru: 'Переливающаяся цветная поверхность внутри цифр смещается вслед за указателем.',
                en: 'A flowing multicolor surface inside the digits shifts with the pointer.'
            }
        },
        {
            id: 'legendary-metal-fx',
            paint: 'gl',
            tier: 'legendary',
            price: 10000,
            name: { ru: 'Жидкий металл: мастерская', en: 'Liquid Metal FX Workshop' },
            description: { ru: '40 живых металлов с тонкой настройкой. Каждая ячейка хранит один твой металл и покупается отдельно.', en: '40 living metals with fine tuning. Each slot keeps one metal of yours and is bought separately.' },
            multiPurchase: true
        },
        {
            id: 'fire-fill',
            paint: 'clip',
            tier: 'advanced',
            price: 7900,
            name: { ru: 'Живое пламя', en: 'Living Flame' },
            description: {
                ru: 'Анимированное пламя заполняет цифры таймера; огонь остаётся внутри их контура.',
                en: 'Animated flames fill the timer digits and stay clipped to their shape.'
            },
            asset: skinImage('fire-fill.svg')
        },
        {
            id: 'minecraft-dirt',
            paint: 'texture',
            tier: 'textures',
            price: 1200,
            name: { ru: 'Земля Minecraft', en: 'Minecraft Dirt' },
            description: {
                ru: 'Пиксельная коричневая текстура земли Minecraft внутри цифр таймера.',
                en: 'The pixelated brown Minecraft dirt texture fills the timer digits.'
            },
            asset: skinImage('minecraft-dirt.jpg')
        },
        {
            id: 'walnut-veneer',
            paint: 'texture',
            tier: 'textures',
            price: 1700,
            name: { ru: 'Ореховый шпон', en: 'Walnut Veneer' },
            description: {
                ru: 'Тёплая натуральная древесная фактура на цифрах таймера.',
                en: 'A warm, natural walnut grain across the timer digits.'
            },
            asset: skinImage('walnut-veneer.webp')
        },
        {
            id: 'rock-wall',
            paint: 'texture',
            tier: 'textures',
            price: 2000,
            name: { ru: 'Каменная кладка', en: 'Stone Wall' },
            description: {
                ru: 'Шероховатая фактура тёмной каменной стены внутри цифр.',
                en: 'A rough, dark stone-wall texture inside the digits.'
            },
            asset: skinImage('rock-wall.webp')
        },
        {
            id: 'rusty-metal',
            paint: 'texture',
            tier: 'textures',
            price: 2200,
            name: { ru: 'Ржавая сталь', en: 'Rusty Steel' },
            description: {
                ru: 'Фактура потёртого ржавого металла заполняет цифры таймера.',
                en: 'A worn, rusty metal texture fills the timer digits.'
            },
            asset: skinImage('rusty-metal.webp')
        },
        {
            id: 'golden-lava',
            paint: 'texture',
            tier: 'textures',
            price: 2500,
            name: { ru: 'Золотая лава', en: 'Golden Lava' },
            description: {
                ru: 'Золотистые светящиеся трещины и расплавленная фактура внутри цифр таймера.',
                en: 'Glowing golden cracks and a molten surface fill the timer digits.'
            },
            asset: skinImage('golden-lava.jpg')
        }
    ];

    window.TIMER_SKIN_CATALOG = { tiers, skins };
})();
