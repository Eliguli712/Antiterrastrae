(function () {
  if (location.hostname !== 'liveorca.com' || window.top !== window.self) return;
  const automation = /bot\b|crawler|spider|headless|lighthouse|pagespeed|prerender|facebookexternalhit|meta-external(?:agent|fetcher)|slurp|googleother|google-inspectiontool/i;
  if (navigator.webdriver === true || automation.test(navigator.userAgent)) return;

  const measurementId = 'G-0XY79VJXKD';
  const storageKey = 'liveorca-analytics-choice';
  const disableKey = `ga-disable-${measurementId}`;
  const denied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' };
  const allowed = { ...denied, analytics_storage: 'granted' };
  const translations = {
    en: ['Visitor analytics', 'Allow Google Analytics to measure visits to the portfolio and FAAV Assembly Lab?', 'Allow analytics', 'Decline', 'Analytics preferences'],
    de: ['Besucherstatistik', 'Darf Google Analytics Besuche im Portfolio und im FAAV Assembly Lab messen?', 'Statistik erlauben', 'Ablehnen', 'Statistikeinstellungen'],
    el: ['Στατιστικά επισκέψεων', 'Να επιτραπεί στο Google Analytics να μετρά τις επισκέψεις στο χαρτοφυλάκιο και στο FAAV Assembly Lab;', 'Αποδοχή', 'Απόρριψη', 'Ρυθμίσεις στατιστικών'],
    ru: ['Статистика посещений', 'Разрешить Google Analytics измерять посещаемость портфолио и FAAV Assembly Lab?', 'Разрешить', 'Отклонить', 'Настройки статистики'],
  };

  let choice;
  try { choice = localStorage.getItem(storageKey); } catch { /* A choice still applies to the current page. */ }

  let gtag;
  function allowAnalytics() {
    window[disableKey] = false;
    if (gtag) {
      gtag('consent', 'update', allowed);
      return;
    }
    const dataLayer = window.dataLayer ||= [];
    gtag = function () { dataLayer.push(arguments); };
    gtag('consent', 'default', denied);
    gtag('consent', 'update', allowed);
    gtag('js', new Date());

    const path = location.pathname.startsWith('/faav') ? '/faav' : '/';
    const referrer = document.referrer ? new URL(document.referrer) : null;
    gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + path,
      page_referrer: referrer ? referrer.origin + referrer.pathname : '',
    });

    const script = document.createElement('script');
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.async = true;
    document.head.append(script);
  }

  const sheet = document.createElement('style');
  sheet.textContent = `
    #liveorca-analytics-notice { position:relative; z-index:auto; box-sizing:border-box; clear:both;
      inset:auto; width:calc(100% - 2rem); margin:1.25rem auto;
      max-width:48rem; padding: .9rem 1rem; border: 1px solid #a9beb6;
      border-radius: .6rem; background: #fff; color: #162f27; box-shadow: 0 4px 24px #10282124;
      font: .875rem/1.45 system-ui,sans-serif; }
    #liveorca-analytics-notice[hidden] { display: none; }
    #liveorca-analytics-notice h2 { margin: 0; font: 650 1rem/1.35 system-ui,sans-serif; letter-spacing: normal; text-transform: none; }
    #liveorca-analytics-notice p { margin: .35rem 0 .7rem; }
    #liveorca-analytics-notice .analytics-options { display: flex; flex-wrap: wrap; gap: .5rem; }
    #liveorca-analytics-notice button { border: 1px solid #a9beb6; border-radius: .35rem; padding: .4rem .65rem; background: #fff; color: inherit; font: inherit; cursor: pointer; }
    #liveorca-analytics-notice button:hover { background: #edf3ef; }
    .analytics-preferences-wrap { margin: .5rem auto 1.2rem; text-align: center; }
    #liveorca-analytics-preferences { border: 0; padding: .4rem; background: transparent; color: #365a50;
      font: .78rem system-ui,sans-serif; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    @media print { #liveorca-analytics-notice, .analytics-preferences-wrap { display: none; } }
  `;
  document.head.append(sheet);

  const notice = document.createElement('section');
  notice.id = 'liveorca-analytics-notice';
  notice.setAttribute('aria-labelledby', 'liveorca-analytics-heading');
  notice.innerHTML = `<h2 id="liveorca-analytics-heading"></h2><p></p>
    <div class="analytics-options"><button type="button" data-allow></button><button type="button" data-decline></button></div>`;
  const accept = notice.querySelector('[data-allow]');
  const reject = notice.querySelector('[data-decline]');
  const preferencesWrap = document.createElement('div');
  preferencesWrap.className = 'analytics-preferences-wrap';
  const preferences = document.createElement('button');
  preferences.type = 'button';
  preferences.id = 'liveorca-analytics-preferences';
  preferences.setAttribute('aria-controls', notice.id);
  preferencesWrap.append(preferences);
  document.body.append(notice,preferencesWrap);
  const header=document.querySelector('.portfolio-identity');
  if(header)header.after(notice);

  function updateLanguage() {
    const language = document.documentElement.lang.split('-')[0];
    const [title, description, acceptText, rejectText, label] = translations[language] || translations.en;
    notice.querySelector('h2').textContent = title;
    notice.querySelector('p').textContent = description;
    accept.textContent = acceptText;
    reject.textContent = rejectText;
    preferences.textContent = label;
  }

  function showPreferences(show) {
    notice.hidden = !show;
    preferences.setAttribute('aria-expanded', String(show));
  }

  let openedFromPreferences = false;
  function saveChoice(next) {
    choice = next;
    try { localStorage.setItem(storageKey, next); } catch { /* Keep the current page choice. */ }
    if (choice === 'allow') allowAnalytics();
    else {
      window[disableKey] = true;
      gtag?.('consent', 'update', denied);
    }
    showPreferences(false);
    if (openedFromPreferences) preferences.focus({ preventScroll: true });
    openedFromPreferences = false;
  }

  preferences.addEventListener('click', () => {
    openedFromPreferences = notice.hidden;
    showPreferences(openedFromPreferences);
    if (openedFromPreferences) { notice.scrollIntoView({block:"center"});accept.focus({preventScroll:true}); }
  });
  accept.addEventListener('click', () => saveChoice('allow'));
  reject.addEventListener('click', () => saveChoice('decline'));
  new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  updateLanguage();
  showPreferences(choice !== 'allow' && choice !== 'decline');
  if (choice === 'allow') allowAnalytics();
})();
