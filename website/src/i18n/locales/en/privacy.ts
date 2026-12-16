export const privacyEn = `<p class="badge">
  <span class="stop sm" aria-hidden="true"></span>
  <span>ru.nebudu.app · небуду.рф</span>
</p>
<h1 id="privacy-title" class="privacy-title">
  Privacy <span class="nowrap">policy<i class="stop" aria-hidden="true"></i></span>
</h1>
<p class="lead">
  Version dated 15 December 2026. This document describes how data is handled in the
  I Won't. Android app (originally «Не буду.», package ID <code>ru.nebudu.app</code>), on the project website, <code>небуду.рф</code>, and in the project’s Telegram bots.
</p>

<section class="privacy-section" id="general">
  <h2>1. General provisions</h2>
  <p>
    I Won't. is a free community project that helps people overcome nicotine and alcohol dependence.
    The website and Android app do not use registration or a shared user account. The project's
    Telegram bots are separate services; their data handling is described in Section 2.
  </p>
  <p>
    On the website, your diary, notes, reasons, dates and progress are stored locally in your browser
    (<code>IndexedDB</code>). The Android app stores user data on your device.
    The developer does not obtain access to these records, sell them or pass them on to anyone.
  </p>
  <p>
    Yandex Metrica may be enabled on the public part of the site only with your consent and without
    sending personal entries. Any interaction with Telegram takes place directly through
    Telegram and the relevant bots.
  </p>
</section>

<section class="privacy-section" id="telegram-bots">
  <h2>2. Project Telegram bots</h2>
  <p>
    The “I DON'T SMOKE” and “I DON'T DRINK” Telegram bots are separate project services.
    Data you send to the bots is processed by Telegram and Cloudflare infrastructure. The bots
    run on Cloudflare Workers, while profiles and progress history are stored in Cloudflare D1.
  </p>
  <p>To operate, the bots receive your Telegram ID and the messages you send them. Depending on the bot, the following information is stored:</p>
  <ul class="privacy-list">
    <li>
      <strong>“I DON'T SMOKE”:</strong> your Telegram ID and chat ID, smoking settings, streak
      dates, the time and number of cigarettes entered when logging a lapse, achievements,
      delivery records and unfinished dialog state.
    </li>
    <li>
      <strong>“I DON'T DRINK”:</strong> your Telegram ID, language and settings, dates and
      history of alcohol-free periods, episodes, previous-habit and spending details,
      achievements, notification schedules, delivery records and unfinished form state.
      The text of answers to symptom questions is not stored; safety-related notes used to
      choose more cautious content may be saved in your profile.
    </li>
  </ul>
  <p>
    The bots do not store a full chat transcript, your name or your phone number. Telegram
    processes messages under its own policies; the bot's name may appear in notifications
    on your lock screen.
  </p>
  <p>
    The website and Android app do not automatically send your personal entries to the bots.
    Using a bot does not sync data with your personal space on the website or in the app.
  </p>
  <p>
    For questions about accessing or deleting your bot data, contact the developer using
    the contact details in Section 4 of this policy. Clearing your Telegram message history
    does not by itself delete your profile or records from the bot database. Technical
    records and Cloudflare D1 backups may remain separately, depending on infrastructure
    settings and Cloudflare policies. Deleting data from the website or Android app does
    not affect Telegram bot data.
  </p>
</section>

<section class="privacy-section" id="local-data">
  <h2>3. What data is stored locally</h2>
  <p>Information you enter in the website and Android app stays on your device:</p>
  <ul class="privacy-list">
    <li>
      <strong>Android app (I Won't.):</strong> the local SQLite database (Room) and the local settings
      store (DataStore) keep selected tracks (“I DON'T SMOKE”, “I DON'T DRINK”), start dates and
      completed attempts, inputs for estimated calculations, diary check-ins and notes, personal reasons,
      local reminder settings and home screen widget configurations. Android’s system cloud backup
      is disabled (<code>android:allowBackup=&quot;false&quot;</code>).
    </li>
    <li>
      <strong>Website (небуду.рф):</strong> the demo counter runs only in memory until you reload the page.
      Your diary, notes, reasons, dates and progress in your personal space are stored locally in your
      browser’s <code>IndexedDB</code>. Anyone using the same browser profile can see these entries. Your analytics preference is stored separately in <code>localStorage</code>. The current tab’s <code>sessionStorage</code> temporarily stores the selected track, navigation context and support timer state. If saving an analytics refusal fails, it may also hold a refusal marker.
    </li>
  </ul>
</section>

<section class="privacy-section" id="network">
  <h2>4. Network access and optional analytics</h2>
  <ul class="privacy-list">
    <li>
      The Android app <strong>does not request internet access permission (<code>INTERNET</code>)</strong>
      and works entirely offline.
    </li>
    <li>
      There is no registration, no user accounts and no advertising in the app or on the website. The Android app has no analytics.
    </li>
    <li>
      The website is served as static files, uses a <code>no-referrer</code> policy and does not use external fonts.
    </li>
  </ul>
  <h3 id="analytics">Consent to website analytics</h3>
  <p>
    If you choose “Allow analytics”, the site will enable Yandex Metrica to understand which sections
    visitors use on the public part of the site. Metrica receives information about visits to the public
    page, the referral source (domain and standard UTM campaign labels), technical information about the connection, browser and device, and records of some interactions
    on the public page, such as opening an FAQ answer. Metrica may use cookies to count visits.
    This data is processed by Yandex Metrica (Yandex LLC).
  </p>
  <p>
    Personal entries from your personal space are not sent to Metrica. Your diary, notes, reasons,
    selected track, dates and progress stay in your browser, and the Metrica counter does not run in
    your personal space. Session Replay, scroll maps, click maps and form analytics are disabled.
  </p>
  <p>
    If you choose “Essential only”, the site works in full without Metrica. You can change your choice
    or withdraw consent at any time using “Privacy settings” at the bottom of the page. Withdrawing
    consent turns off analytics. If the browser cannot save the refusal or remove old permission, the site disables analytics in the current tab and warns you to try again or clear the site’s data.
  </p>
  <p>
    For questions about data processing, contact <a href="mailto:me@juldashev.ru">me@juldashev.ru</a>
    or reach out on Telegram at
    <a href="https://t.me/goldlexx" target="_blank" rel="noopener noreferrer">@goldlexx<span class="sr-only"> (opens in a new tab)</span></a>.
  </p>
  <p>
    See <a href="https://yandex.ru/legal/confidential/ru/" target="_blank" rel="noopener noreferrer">Yandex’s privacy policy<span class="sr-only"> (opens in a new tab)</span></a> for more about Yandex’s data.
    Yandex also offers a <a href="https://yandex.ru/support/metrica/ru/general/opt-out" target="_blank" rel="noopener noreferrer">Metrica blocker<span class="sr-only"> (opens in a new tab)</span></a>.
  </p>
</section>

<section class="privacy-section" id="permissions">
  <h2>5. Android app permissions</h2>
  <ul class="privacy-list">
    <li>
      <strong><code>POST_NOTIFICATIONS</code></strong> (Android 13 and later) is requested only after
      you explicitly turn on the daily reminder in Settings. Reminders are off by default. If you deny or
      revoke this permission, notifications are not sent.
    </li>
    <li>
      <strong><code>RECEIVE_BOOT_COMPLETED</code></strong> is used only to restore the schedules of
      reminders already enabled, locally, after your device restarts.
    </li>
    <li>
      The AndroidX Glance and WorkManager libraries use permissions to update widgets
      (<code>WAKE_LOCK</code>, <code>ACCESS_NETWORK_STATE</code>, <code>FOREGROUND_SERVICE</code>).
      These permissions do not send data to external servers because the app has no network access.
    </li>
    <li>
      The “Data and privacy” card opens this page in an external browser only when you tap it.
    </li>
  </ul>
</section>

<section class="privacy-section" id="backups">
  <h2>6. Backups and data deletion</h2>
  <p>
    You can manually export your saved data from the website. The JSON file contains personal data
    and is not automatically encrypted. You cannot upload it back to the site yet.
    The Android app supports export and restore from its own backup. You are responsible for
    keeping the downloaded file safe.
  </p>
  <p>
    At any time, you can delete the entries for one track (“I DON'T SMOKE” or “I DON'T DRINK”),
    delete all personal data in Settings, uninstall the app or clear the website’s data in your browser. A full website reset clears entries, settings and temporary context in open tabs and withdraws analytics consent. A technical reset marker prevents stale records from returning; an analytics refusal marker may remain. Browser restrictions may prevent complete cleanup. Downloaded files, Telegram data and other browser profiles are unaffected.
  </p>
</section>

<section class="privacy-section" id="medical">
  <h2>7. Medical disclaimer</h2>
  <p>
    I Won't. provides information and support. It is not a medical device, does not diagnose
    conditions and does not replace a consultation with a doctor. If you have seizures,
    hallucinations or severe confusion, or if there is a threat to life, call your local emergency number
    immediately for emergency medical help (EU — <strong>112</strong>, US — <strong>911</strong>).
  </p>
</section>

<section class="privacy-section" id="resources">
  <h2>8. Project resources</h2>
  <p>
    Official website: <a href="/en/">небуду.рф</a>. Links to the project’s Telegram bots,
    <a href="https://t.me/ne_kuryu_progress_bot" target="_blank" rel="noopener noreferrer">I DON'T SMOKE on Telegram<span class="sr-only"> (opens in a new tab)</span></a>
    (@ne_kuryu_progress_bot) and
    <a href="https://t.me/happy_without_alcohol_bot" target="_blank" rel="noopener noreferrer">I DON'T DRINK on Telegram<span class="sr-only"> (opens in a new tab)</span></a>, open only when you choose to follow them.
    They do not send any entries or data from the app or website.
    Any interaction with Telegram takes place directly through Telegram and the relevant bots.
  </p>
</section>`;
