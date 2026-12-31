/* Next Cube Pro privacy policy. Kept local so it is available offline and on every
 * deployment; the visible language follows the application's UI language. */
(function () {
    const policy = {
        en: {
            title: 'Next Cube Pro Privacy Policy',
            meta: 'Effective date: 31 December 2026 · Website: https://nextcubepro.com · Support: support@nextcubepro.com',
            html: `
                <div role="heading" aria-level="3">1. Introduction</div>
                <p>Next Cube Pro (“NCP”, “we”, “our”, or the “Service”) is an online speedcubing service that provides a timer, solve history, statistics, and a global leaderboard.</p>
                <p>This Privacy Policy explains what information may be processed when you use NCP, why it is processed, where it is stored, and how you can manage your information.</p>
                <div role="heading" aria-level="3">2. Information We Process</div>
                <div role="heading" aria-level="4">2.1. Account information</div>
                <p>When you register or sign in, the Service may process your UID, email address, display name, chosen nickname, sign-in method (email/password or Google), and technical account information provided by the authentication service. Passwords are handled by Firebase Authentication; NCP does not access or store them in plain text.</p>
                <div role="heading" aria-level="4">2.2. Solves and statistics</div>
                <p>NCP may process solve times and dates, scrambles, disciplines and sessions, penalties (+2 and DNF), personal bests, averages, previously saved daily-scramble results, achievements, progress, coins, titles, skins, rewards, settings, and information needed to synchronize the Service across devices.</p>
                <div role="heading" aria-level="4">2.3. Leaderboard information</div>
                <p>For the global leaderboard, NCP may send a technical user identifier, public nickname and title, coins, streak, total solves, training time, personal bests, averages and current averages to a separate storage service. These details may be visible to website visitors. Do not put personal information in a public nickname. Complete solve history is not sent to Upstash Redis for leaderboard purposes; it is stored in Firebase Cloud Firestore.</p>
                <div role="heading" aria-level="4">2.4. Technical information</div>
                <p>Requests may include IP address, browser/device information, request URL and path, date and time, response codes, and technical error messages. Infrastructure providers such as Cloudflare may process these details under their own configurations and retention policies.</p>
                <div role="heading" aria-level="4">2.5. Camera</div>
                <p>NCP uses the camera only if you turn on the camera timer and allow the camera in your browser. The picture is processed on your device, only to see whether your hands are in the chosen frames and to start and stop the timer. Video and pictures are not recorded, not stored and not sent to us or to anyone else, and NCP does not identify people. After the calibration, the positions of the frames and average colours of small parts of the picture are kept in your browser. The camera is turned off together with the feature, and you can withdraw the permission in the browser at any time. Solves timed by the camera are marked as such in your history.</p>
                <div role="heading" aria-level="3">3. Services and Data Storage</div>
                <p>NCP uses Firebase Authentication, Firebase Cloud Firestore, Cloudflare Pages, Cloudflare Workers, Upstash Redis, and Google Sign-In. Source code is stored in GitHub; this does not by itself give GitHub users' solve histories. NCP currently does not use a separate website analytics service. Providers may process data in different countries under their own policies.</p>
                <div role="heading" aria-level="3">4. Local Browser Storage</div>
                <p>NCP may store local sessions and solves, interface preferences, synchronization information, and queued operations in your browser. Recent copies of solves are also kept in the browser for restoring. If you turn on autosave, NCP writes files with your solves to the folder you choose on your device; these files are not sent to us and are not removed with the account. Signing out does not necessarily delete local sessions or solves, so take care on shared devices.</p>
                <div role="heading" aria-level="3">5. How We Use Information</div>
                <p>Information is used to authenticate accounts, operate the timer, save solves, calculate statistics, synchronize devices, operate the leaderboard, maintain progress and rewards, protect the Service, diagnose errors, prevent abuse, and carry out user-requested actions. We do not claim to sell user profiles or provide solve histories to advertisers.</p>
                <div role="heading" aria-level="3">6. Account and Data Deletion</div>
                <p>You can delete your account through NCP settings. The process is intended to delete the authentication account, related Firestore data, leaderboard entries, and corresponding local data. Deletion is irreversible. Signing out is not account deletion. Technical logs, backups, or provider-held records may remain for periods set by providers, their policies, or applicable law. Contact us if expected deletion does not complete.</p>
                <div role="heading" aria-level="3">7. Data Retention</div>
                <p>Information is retained as long as needed for the relevant NCP features or until deletion, unless additional retention is required for legitimate technical or legal purposes. Retention periods for provider logs and backups depend on plans, configurations, and internal policies.</p>
                <div role="heading" aria-level="3">8. Data Security</div>
                <p>HTTPS and secure connections are used where supported. Server-side credentials, including the Upstash Redis token, must remain in server-side secrets and are not included in client-side JavaScript. No method can guarantee absolute security.</p>
                <div role="heading" aria-level="3">9. Cookies and Advertising Technologies</div>
                <p>NCP uses browser storage and authentication mechanisms needed to operate the Service. NCP currently shows no advertising and loads no advertising scripts. If this changes, this policy will be updated first.</p>
                <div role="heading" aria-level="3">10. User Rights</div>
                <p>Depending on applicable law, you may request access, correction, deletion, withdrawal of consent where applicable, or lodge a complaint with a data protection authority. Contact us for requests that cannot be handled in the interface.</p>
                <div role="heading" aria-level="3">11. Changes to This Policy</div>
                <p>This policy may be updated as NCP, its providers, or legal requirements change. The current version is published with its effective date.</p>
                <div role="heading" aria-level="3">12. Support</div>
                <p>Next Cube Pro<br>Support email: <a href="mailto:support@nextcubepro.com">support@nextcubepro.com</a><br>Website: https://nextcubepro.com</p>`
        },
        ru: {
            title: 'Политика конфиденциальности Next Cube Pro',
            meta: 'Дата вступления в силу: 31.12.2026 · Сайт: https://nextcubepro.com · Служба поддержки: support@nextcubepro.com',
            html: `
                <div role="heading" aria-level="3">1. Общие положения</div>
                <p>Next Cube Pro (NCP, «сайт» или «сервис») — онлайн-сервис для спидкубинга с таймером, историей сборок, статистикой и глобальной таблицей лидеров.</p>
                <p>Политика объясняет, какие данные обрабатываются, для чего они нужны, где хранятся и как ими управлять.</p>
                <div role="heading" aria-level="3">2. Какие данные мы обрабатываем</div>
                <div role="heading" aria-level="4">2.1. Данные аккаунта</div>
                <p>При регистрации или входе могут обрабатываться UID, адрес электронной почты, отображаемое имя и никнейм, способ входа (почта/пароль или Google), а также технические сведения сервиса аутентификации. Пароли обрабатывает Firebase Authentication; NCP не получает и не хранит их в открытом виде.</p>
                <div role="heading" aria-level="4">2.2. Результаты сборок и статистика</div>
                <p>Могут обрабатываться время и дата сборок, скрамблы, дисциплины и сессии, штрафы (+2 и DNF), личные рекорды, средние значения, ранее сохранённые результаты ежедневных скрамблов, достижения, прогресс, монеты, титулы, скины, награды, настройки и данные для синхронизации между устройствами.</p>
                <div role="heading" aria-level="4">2.3. Данные таблицы лидеров</div>
                <p>Для глобального рейтинга NCP может передавать технический идентификатор, публичный никнейм и титул, монеты, серию, число сборок, тренировочное время, рекорды, средние значения и текущие средние. Эти сведения могут быть видны посетителям сайта — не указывайте в публичном нике личные данные. Полная история сборок не передаётся в Upstash Redis для рейтинга и хранится в Firebase Cloud Firestore.</p>
                <div role="heading" aria-level="4">2.4. Технические данные</div>
                <p>В запросах могут обрабатываться IP-адрес, сведения о браузере и устройстве, URL и путь запроса, дата и время, коды ответа и технические сообщения об ошибках. Инфраструктурные провайдеры, включая Cloudflare, могут обрабатывать их по своим настройкам и срокам хранения.</p>
                <div role="heading" aria-level="4">2.5. Камера</div>
                <p>NCP использует камеру, только если вы включили таймер через камеру и разрешили камеру в браузере. Картинка обрабатывается на вашем устройстве и нужна только для того, чтобы понять, лежат ли руки в выбранных рамках, и запустить или остановить таймер. Видео и снимки не записываются, не хранятся и не отправляются ни нам, ни кому-либо ещё; людей NCP не распознаёт. После калибровки в вашем браузере хранятся положение рамок и средние цвета небольших участков картинки. Камера выключается вместе с функцией, а разрешение можно в любой момент отозвать в браузере. Сборки, засечённые камерой, отмечены в вашей истории.</p>
                <div role="heading" aria-level="3">3. Где хранятся данные</div>
                <p>NCP использует Firebase Authentication, Firebase Cloud Firestore, Cloudflare Pages, Cloudflare Workers, Upstash Redis и Google Sign-In. Исходный код хранится в GitHub; это само по себе не передаёт GitHub историю сборок пользователей. В текущей конфигурации отдельный сервис веб-аналитики не используется. Провайдеры могут обрабатывать данные в разных странах по собственным политикам.</p>
                <div role="heading" aria-level="3">4. Локальное хранение в браузере</div>
                <p>NCP может хранить в браузере локальные сессии и сборки, настройки интерфейса, сведения синхронизации и очередь неотправленных операций. Выход из аккаунта не обязательно удаляет локальные сессии и сборки, поэтому на общем устройстве нужно самостоятельно защищать эти данные. Для восстановления в браузере также хранятся последние копии сборок. Если включить автосохранение, NCP записывает файлы со сборками в выбранную тобой папку на устройстве; нам эти файлы не отправляются и вместе с аккаунтом не удаляются.</p>
                <div role="heading" aria-level="3">5. Для чего используются данные</div>
                <p>Данные нужны для входа, работы таймера, сохранения сборок, расчёта статистики, синхронизации, таблицы лидеров, прогресса и наград, защиты сервиса, диагностики ошибок, предотвращения злоупотреблений и выполнения действий пользователя. Мы не заявляем о продаже профилей или передаче истории сборок рекламодателям.</p>
                <div role="heading" aria-level="3">6. Удаление аккаунта и данных</div>
                <p>Аккаунт можно удалить через настройки NCP. Процесс предназначен для удаления аккаунта аутентификации, связанных данных Firestore, записей в таблице лидеров и соответствующих локальных данных. Удаление необратимо. Выход из аккаунта не равнозначен удалению. Технические журналы, резервные копии и записи у провайдеров могут сохраняться по их настройкам, политикам и требованиям закона. Если удаление не завершилось, обратитесь к нам.</p>
                <div role="heading" aria-level="3">7. Сроки хранения</div>
                <p>Данные хранятся столько, сколько нужно для функций NCP, либо до удаления, если дополнительное хранение не требуется по техническим или юридическим причинам. Сроки хранения журналов и резервных копий провайдеров зависят от тарифов, настроек и внутренних правил.</p>
                <div role="heading" aria-level="3">8. Защита данных</div>
                <p>Для передачи используются HTTPS и защищённые соединения там, где это предусмотрено интеграцией. Серверные секреты, включая токен Upstash Redis, хранятся только на сервере и не включаются в клиентский JavaScript. Абсолютная безопасность не гарантируется.</p>
                <div role="heading" aria-level="3">9. Файлы cookie и реклама</div>
                <p>NCP использует браузерное хранилище и аутентификацию, необходимые для работы. Сейчас NCP не показывает рекламу и не загружает рекламные скрипты. Если это изменится, политика будет обновлена заранее.</p>
                <div role="heading" aria-level="3">10. Права пользователей</div>
                <p>В зависимости от закона пользователь может запросить доступ, исправление или удаление данных, отозвать согласие в применимых случаях либо обратиться в компетентный орган. Для остальных запросов свяжитесь с нами.</p>
                <div role="heading" aria-level="3">11. Изменения политики</div>
                <p>Политика может обновляться при изменении NCP, провайдеров или законодательства. Актуальная версия публикуется с датой вступления в силу.</p>
                <div role="heading" aria-level="3">12. Служба поддержки</div>
                <p>Next Cube Pro<br>Электронная почта службы поддержки: <a href="mailto:support@nextcubepro.com">support@nextcubepro.com</a><br>Сайт: https://nextcubepro.com</p>`
        }
    };

    window.NextCubeProPrivacyPolicy = {
        get(lang) { return policy[lang === 'ru' ? 'ru' : 'en']; }
    };
})();
