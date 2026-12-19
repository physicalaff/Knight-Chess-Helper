/* Private extension page. Never read a website, URL input, current selection
 * or clipboard automatically. No tab IDs, message bridge, stored game or
 * engine results are shared with websites (including Chess.com). */
'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const appConfig = { lang: navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en' };
try {
    const saved = localStorage.getItem('knight-review-language');
    if (['en', 'ru'].includes(saved)) appConfig.lang = saved;
} catch { /* local storage can be disabled */ }
const words = {
    en: { language: 'Language', kicker: 'POST-GAME STUDY', title: 'Review a finished game',
        intro: 'Paste the PGN of a completed game. Find the turning point, compare the lines and take the lesson into your next game.',
        privacy: 'Private by default. No connection to live boards.',
        review_elo_note: 'Performance Elo is an estimate for this game, not an account rating.',
        review_failed: 'Local analysis failed. Try a shorter game or a lower depth.' },
    ru: { language: 'Язык', kicker: 'РАЗБОР ПАРТИИ', title: 'Разберите сыгранную партию',
        intro: 'Вставьте PGN завершённой партии. Найдите переломный момент, сравните варианты и возьмите вывод в следующую игру.',
        privacy: 'Данные остаются в браузере. Связи с игровыми досками нет.',
        review_elo_note: 'Приблизительный Elo относится к этой партии, а не к рейтингу аккаунта.',
        review_failed: 'Ошибка локального анализа. Попробуйте меньшую глубину или более короткую партию.' }
};
const t = key => words[appConfig.lang][key];
const showNotification = text => { if (KnightReviewPage.allowed()) $('notice').textContent = text; };

const KnightReviewPage = (() => {
    let suspended = false;
    function allowed() {
        try {
            return !suspended && window === window.top &&
                location.href === chrome.runtime.getURL('review.html');
        } catch { return false; }
    }
    function render() {
        if (!allowed()) return;
        const pg = $('ch-panel');
        document.documentElement.lang = appConfig.lang;
        document.title = 'Knight · ' + t('title');
        $('language-name').textContent = t('language');
        $('language').value = appConfig.lang;
        $('kicker').textContent = t('kicker');
        $('page-title').textContent = t('title');
        $('page-intro').textContent = t('intro');
        $('privacy-note').textContent = t('privacy');
        $('notice').textContent = '';
        $('ch-content').innerHTML = KnightReview.html();
        KnightReview.bind();
        pg.hidden = false;
    }
    function suspend() {
        suspended = true;
        KnightReview.invalidate();
        $('ch-panel').hidden = true;
        $('ch-content').replaceChildren();
        $('notice').textContent = '';
    }
    function resume() {
        suspended = false;
        if (allowed()) render(); else suspend();
    }
    // A cross-document navigation discards the realm. Same-document moves
    // and the back/forward cache also invalidate the old job and its worker.
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', e => { if (e.persisted) resume(); });
    window.addEventListener('hashchange', () => { suspend(); resume(); });
    window.addEventListener('popstate', () => { suspend(); resume(); });
    $('language').onchange = e => {
        if (!allowed() || !['en', 'ru'].includes(e.target.value)) return;
        const input = $('ch-pgn')?.value || '';
        KnightReview.invalidate();
        appConfig.lang = e.target.value;
        try { localStorage.setItem('knight-review-language', appConfig.lang); } catch {}
        render();
        $('ch-pgn').value = input;
        $('ch-pgn').dispatchEvent(new Event('input'));
    };
    return { allowed, render };
})();
KnightReviewPage.render();
