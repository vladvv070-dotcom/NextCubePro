// What a search engine reads: the head of every page, and the texts that the
// code of the site writes itself, so they have no data-tr. Used by stamp.js.
// One search phrase stands here once: repeating it looks like spam to Google.
exports.site = 'https://nextcubepro.com/';
exports.locales = { ru: 'ru_RU', en: 'en_US' };

// Every section has an address in both languages. An address is chosen once: GitHub
// Pages can not send visitors from an old one to a new one. heading and lead are
// seen on the page, the long texts are in tools/articles. A new section: here, its
// article, its place in index.html and its addresses in sw.js.
exports.sections = {};
exports.sections.home = {
    ru: {
        address: '',
        title: 'Таймер для кубика Рубика онлайн – Speedcubing Timer | Next Cube Pro',
        description: 'Бесплатный таймер для спидкубинга: скрамблы WCA, статистика Ao5 и Ao12, тренажёр OLL и PLL, умные кубы. Работает без интернета, на телефоне и компьютере.',
        keywords: 'таймер для кубика Рубика, спидкубинг, скрамблы WCA, статистика Ao5, тренажёр OLL и PLL, умный куб',
        ogTitle: 'Next Cube Pro – таймер для кубика Рубика',
        ogDescription: 'Скрамблы WCA, статистика, тренажёр алгоритмов, умные кубы и живой 3D-куб. Бесплатно и без установки.',
        image: 'images/share-ru.jpg',
        features: [
            'Скрамблы WCA: от 2x2 до 7x7, пирамидка, мегаминкс, скьюб, Square-1, Clock, сборка одной рукой и вслепую',
            'Средние Ao5, Ao12 и Ao100, графики и история сборок',
            'Тренажёр алгоритмов: CFOP, Roux, ZZ, Petrus',
            'Умные кубы и таймеры по Bluetooth, разбор сборки по этапам',
            'Режим соревнования и комментатор с разными характерами',
            'Перенос сборок из csTimer, CubeDesk, Twisty Timer и Last Cube X'
        ]
    },
    en: {
        address: 'en/',
        title: 'Online Rubik\'s Cube Timer for Speedcubing | Next Cube Pro',
        description: 'Free speedcubing timer: WCA scrambles, Ao5 and Ao12 statistics, OLL and PLL trainer, smart cubes. Works offline, on phones and computers.',
        keywords: 'rubik\'s cube timer, speedcubing, WCA scrambles, Ao5 statistics, OLL and PLL trainer, smart cube',
        ogTitle: 'Next Cube Pro – Rubik\'s Cube Timer',
        ogDescription: 'WCA scrambles, statistics, algorithm trainer, smart cubes and a live 3D cube. Free, nothing to install.',
        image: 'images/share-en.jpg',
        features: [
            'WCA scrambles: 2x2 to 7x7, Pyraminx, Megaminx, Skewb, Square-1, Clock, one-handed and blindfolded',
            'Ao5, Ao12 and Ao100 averages, charts and solve history',
            'Algorithm trainer: CFOP, Roux, ZZ, Petrus',
            'Bluetooth smart cubes and timers, analysis of every stage of a solve',
            'Competition mode and a commentator with different moods',
            'Import from csTimer, CubeDesk, Twisty Timer and Last Cube X'
        ]
    }
};

exports.sections.algs = {
    ru: {
        address: 'algoritmy/',
        title: 'Алгоритмы для кубика Рубика 3x3: OLL, PLL, F2L | Next Cube Pro',
        description: 'Алгоритмы сборки кубика Рубика с картинками и тренажёром: все OLL и PLL, пары F2L, Roux, ZZ и ZBLL. Отмечайте выученное и тренируйте слабые случаи бесплатно.',
        keywords: 'алгоритмы кубика Рубика, формулы OLL, PLL алгоритмы, F2L, тренажёр алгоритмов, метод Фридрих',
        ogTitle: 'Алгоритмы кубика Рубика с тренажёром',
        ogDescription: 'OLL, PLL, F2L, Roux, ZZ и Petrus: картинки, формулы и тренировка на время.',
        image: 'images/share-algs-ru.jpg',
        name: 'Алгоритмы',
        heading: 'Алгоритмы сборки кубика Рубика',
        lead: 'Картинки, формулы и тренажёр для CFOP, Roux, ZZ и Petrus. Выберите, что хотите выучить.'
    },
    en: {
        address: 'en/algorithms/',
        title: 'Rubik\'s Cube Algorithms 3x3: OLL, PLL, F2L | Next Cube Pro',
        description: 'Rubik\'s Cube algorithms with pictures and a trainer: every OLL and PLL, F2L pairs, Roux, ZZ and ZBLL. Mark what you know and drill your weak cases for free.',
        keywords: 'rubik\'s cube algorithms, OLL algorithms, PLL algorithms, F2L, algorithm trainer, CFOP method',
        ogTitle: 'Rubik\'s Cube Algorithms with a Trainer',
        ogDescription: 'OLL, PLL, F2L, Roux, ZZ and Petrus: pictures, sequences and timed practice.',
        image: 'images/share-algs-en.jpg',
        name: 'Algorithms',
        heading: 'Rubik\'s Cube Algorithms',
        lead: 'Pictures, sequences and a trainer for CFOP, Roux, ZZ and Petrus. Choose what you want to learn.'
    }
};
exports.sections.bluetooth = {
    ru: {
        address: 'bluetooth-taymer/',
        title: 'Bluetooth-таймер для кубика Рубика и умных кубов | Next Cube Pro',
        description: 'Подключите по Bluetooth умный куб GAN, MoYu, QiYi, GoCube или спидкубинг-таймер: время запускается и останавливается само. Прямо в браузере, без приложений.',
        keywords: 'bluetooth таймер для кубика Рубика, умный куб, GAN, MoYu, QiYi, подключить умный куб, GAN Smart Timer',
        ogTitle: 'Bluetooth-таймер для кубика Рубика',
        ogDescription: 'Подключите умный куб или таймер в браузере: время, этапы и живой 3D-куб.',
        image: 'images/share-bluetooth-ru.jpg',
        name: 'Bluetooth',
        heading: 'Bluetooth-таймер для кубика Рубика',
        lead: 'Подключите умный куб или спидкубинг-таймер, и время будет запускаться и останавливаться само.'
    },
    en: {
        address: 'en/bluetooth-timer/',
        title: 'Bluetooth Cube Timer for GAN, MoYu, QiYi | Next Cube Pro',
        description: 'Connect a GAN, MoYu, QiYi or GoCube smart cube or a speedcubing timer over Bluetooth: the time starts and stops by itself. In the browser, no app needed.',
        keywords: 'bluetooth cube timer, smart cube timer, GAN, MoYu, QiYi, connect smart cube, GAN Smart Timer',
        ogTitle: 'Bluetooth Cube Timer',
        ogDescription: 'Connect a smart cube or a timer in the browser: times, stages and a live 3D cube.',
        image: 'images/share-bluetooth-en.jpg',
        name: 'Bluetooth',
        heading: 'Bluetooth Cube Timer',
        lead: 'Connect a smart cube or a speedcubing timer, and the time starts and stops by itself.'
    }
};

exports.sections.about = {
    type: 'AboutPage',
    ru: {
        address: 'o-proekte/',
        title: 'О проекте Next Cube Pro: бесплатный таймер для спидкубинга',
        description: 'Что такое Next Cube Pro: таймер со скрамблами, тренажёр алгоритмов и умные кубы на одном сайте. Сколько стоит, где хранятся сборки, как связаться.',
        keywords: 'Next Cube Pro, о проекте, таймер для спидкубинга, связаться с поддержкой',
        ogTitle: 'О проекте Next Cube Pro',
        ogDescription: 'Таймер, тренажёр алгоритмов и умные кубы на одном бесплатном сайте.',
        image: 'images/share-ru.jpg',
        name: 'О проекте',
        heading: 'О проекте Next Cube Pro',
        lead: 'Бесплатный сайт для спидкубинга: таймер, тренажёр алгоритмов и умные кубы.'
    },
    en: {
        address: 'en/about/',
        title: 'About Next Cube Pro: a Free Speedcubing Timer and Trainer',
        description: 'What Next Cube Pro is: a timer with scrambles, an algorithm trainer and smart cubes on one site. What it costs, where solves are kept and how to contact us.',
        keywords: 'Next Cube Pro, about, speedcubing timer, contact support',
        ogTitle: 'About Next Cube Pro',
        ogDescription: 'A timer, an algorithm trainer and smart cubes on one free site.',
        image: 'images/share-en.jpg',
        name: 'About',
        heading: 'About Next Cube Pro',
        lead: 'A free site for speedcubing: a timer, an algorithm trainer and smart cubes.'
    }
};
exports.sections.privacy = {
    ru: {
        address: 'politika-konfidencialnosti/',
        title: 'Политика конфиденциальности | Next Cube Pro',
        description: 'Какие данные хранит Next Cube Pro и зачем: сборки, аккаунт, таблица лидеров, камера. Где они лежат, как их удалить и куда написать с вопросом.',
        keywords: 'Next Cube Pro, политика конфиденциальности, удаление аккаунта, персональные данные',
        ogTitle: 'Политика конфиденциальности Next Cube Pro',
        ogDescription: 'Какие данные хранит сайт, зачем и как их удалить.',
        image: 'images/share-ru.jpg',
        name: 'Политика конфиденциальности',
        heading: 'Политика конфиденциальности',
        lead: 'Какие данные хранит Next Cube Pro, зачем они нужны и как ими управлять.'
    },
    en: {
        address: 'en/privacy-policy/',
        title: 'Privacy Policy | Next Cube Pro',
        description: 'What data Next Cube Pro keeps and why: solves, the account, the leaderboard, the camera. Where it is stored, how to delete it and whom to ask.',
        keywords: 'Next Cube Pro, privacy policy, delete account, personal data',
        ogTitle: 'Next Cube Pro Privacy Policy',
        ogDescription: 'What data the site keeps, why, and how to delete it.',
        image: 'images/share-en.jpg',
        name: 'Privacy Policy',
        heading: 'Privacy Policy',
        lead: 'What data Next Cube Pro keeps, what it is for and how to manage it.'
    }
};

// id: [Russian, English]
exports.byId = {
    targetTimeBtnLabel: ['Цель по времени', 'Target Time'],
    honestModeBtnLabel: ['Честный режим', 'Honest Mode'],
    leaderboardMenuLabel: ['Таблица лидеров', 'Leaderboard'],
    sessionSwitchName: ['Без сессии', 'No Session'],
    commentaryText: ['Давай покажем, на что способен!', 'Let\'s show what you\'re capable of!'],
    holdDelayValue: ['Задержка удержания: 600 ms', 'Hold delay: 600 ms'],
    customPhrasesOpenTitle: ['Добавить свои фразы', 'Add your own phrases'],
    customPhrasesOpenDesc: ['Личные реплики для каждого режима и события', 'Personal replies for every bot mood and event'],
    analyticsTimePreview: ['Сейчас: 00:00', 'Current: 00:00'],
    customPhrasesTitle: ['Свои фразы комментатора', 'Your commentary phrases'],
    customPhrasesMoodLabel: ['Режим бота', 'Bot mood'],
    customPhrasesCategoryLabel: ['Категория события', 'Event category'],
    customPhrasesTextLabel: ['Фраза', 'Phrase'],
    addCustomPhrase: ['Добавить фразу', 'Add phrase'],
    customPhrasesListTitle: ['Добавленные фразы', 'Added phrases'],
    progressionTitle: ['Прогресс', 'Progress'],
    progressionAchievementsTab: ['Достижения', 'Achievements'],
    progressionDailyTab: ['Задания дня', 'Daily Tasks'],
    shopTitle: ['Магазин', 'Shop'],
    shopSkinsTab: ['Скины', 'Skins'],
    shopEffectsTab: ['Эффекты', 'Effects'],
    shopItemsTab: ['Предметы', 'Items'],
    shopTitlesTab: ['Титулы', 'Titles'],
    shopSkinsTitle: ['Скины', 'Skins'],
    shopEffectsTitle: ['Эффекты', 'Effects'],
    shopItemsTitle: ['Предметы', 'Items'],
    shopTitlesTitle: ['Титулы', 'Titles'],
    leaderboardTitle: ['Таблица лидеров', 'Leaderboard'],
    leaderboardGroupLabel: ['Рейтинг', 'Rating'],
    leaderboardPuzzleLabel: ['Головоломка', 'Puzzle'],
    leaderboardAverageLabel: ['Среднее', 'Average'],
    leaderboardPlayerLabel: ['Игрок', 'Player'],
    leaderboardResultLabel: ['Результат', 'Result'],
    trendLabel: ['Недостаточно данных', 'Not enough data'],
    sessionDetailsTitle: ['Без сессии', 'No Session'],
    algsModalTitle: ['Тренажёр алгоритмов', 'Algorithm trainer'],
    authAccountTitle: ['Ник', 'Nickname'],
    authSyncStatusText: ['Проверка облака…', 'Checking the cloud…'],
    authSyncNowBtn: ['Синхронизировать сейчас', 'Sync now'],
    authChangeNicknameBtn: ['Изменить ник', 'Change nickname'],
    authDeleteAccountBtn: ['Удалить аккаунт', 'Delete account'],
    authChangeNicknameTitle: ['Изменить ник', 'Change nickname'],
    authNewNicknameLabel: ['Новый ник', 'New nickname'],
    authChangeNicknameCancelBtn: ['Отмена', 'Cancel'],
    authChangeNicknameSaveBtn: ['Сохранить', 'Save'],
    authDeleteAccountTitle: ['Удалить аккаунт?', 'Delete the account?'],
    authDeleteAccountWarning: [
        'Это действие необратимо. Будут удалены аккаунт, сборки, синхронизация и записи в таблице лидеров.',
        'This cannot be undone. The account, solves, sync and leaderboard entries will be deleted.'
    ],
    authDeleteAccountCancelBtn: ['Отмена', 'Cancel'],
    authDeleteAccountConfirmBtn: ['Удалить навсегда', 'Delete forever']
};
