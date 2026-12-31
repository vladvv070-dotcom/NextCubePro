// What a search engine reads: the head of both pages, and the texts that the
// code of the site writes itself, so they have no data-tr. Used by stamp.js.
// One search phrase stands here once: repeating it looks like spam to Google.
exports.head = {
    ru: {
        url: 'https://nextcubepro.com/',
        locale: 'ru_RU',
        description: 'Бесплатный таймер для спидкубинга: скрамблы WCA, статистика Ao5 и Ao12, тренажёр OLL и PLL, умные кубы. Работает без интернета, на телефоне и компьютере.',
        keywords: 'таймер для кубика Рубика, спидкубинг, скрамблы WCA, статистика Ao5, тренажёр OLL и PLL, умный куб',
        ogTitle: 'Next Cube Pro – таймер для кубика Рубика',
        ogDescription: 'Скрамблы WCA, статистика, тренажёр алгоритмов, умные кубы и живой 3D-куб. Бесплатно и без установки.',
        image: 'https://nextcubepro.com/images/share-ru.jpg',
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
        url: 'https://nextcubepro.com/en/',
        locale: 'en_US',
        description: 'Free speedcubing timer: WCA scrambles, Ao5 and Ao12 statistics, OLL and PLL trainer, smart cubes. Works offline, on phones and computers.',
        keywords: 'rubik\'s cube timer, speedcubing, WCA scrambles, Ao5 statistics, OLL and PLL trainer, smart cube',
        ogTitle: 'Next Cube Pro – Rubik\'s Cube Timer',
        ogDescription: 'WCA scrambles, statistics, algorithm trainer, smart cubes and a live 3D cube. Free, nothing to install.',
        image: 'https://nextcubepro.com/images/share-en.jpg',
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

// id: [Russian, English]
exports.byId = {
    targetTimeBtnLabel: ['Цель по времени', 'Target Time'],
    honestModeBtnLabel: ['Честный режим', 'Honest Mode'],
    leaderboardMenuLabel: ['Таблица лидеров', 'Leaderboard'],
    sessionSwitchName: ['Без сессии', 'No Session'],
    commentaryText: ['Давай покажем, на что способен!', 'Let\'s show what you\'re capable of!'],
    privacyPolicyTitle: ['Политика конфиденциальности', 'Privacy Policy'],
    privacyPolicyCloseBtn: ['Закрыть', 'Close'],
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
    algsModalTitle: ['Тренажёр алгоритмов', 'Algs Trainer'],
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
