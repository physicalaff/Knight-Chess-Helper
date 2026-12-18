// Run runKnightUiChecks() in ui-preview.html. No engine or live game is used.
window.runKnightUiChecks = async () => {
    const results = [];
    const assert = (value, message) => { if (!value) throw new Error(message); };
    for (const [width, height, lang] of [[1000, 700, 'ru'], [400, 600, 'en'], [320, 480, 'ru'], [1000, 360, 'en']]) {
        const frame = document.createElement('iframe');
        frame.style.cssText = `position:fixed;left:0;top:0;border:0;width:${width}px;height:${height}px;z-index:2147483647`;
        const loaded = new Promise(resolve => { frame.onload = resolve; });
        frame.src = `ui-preview.html?lang=${lang}&case=${width}`;
        document.body.append(frame);
        try {
            await loaded;
            const w = frame.contentWindow, d = frame.contentDocument;
            // UI initialization awaits storage before binding controls.
            for (let tries = 0; !d.querySelector('#ch-settings-btn')?.onclick && tries < 120; tries++) {
                await new Promise(resolve => requestAnimationFrame(resolve));
            }
            w.openPanel();
            // Finish entrance animations before measuring panel edges.
            for (const animation of d.getAnimations()) {
                if (Number.isFinite(animation.effect.getComputedTiming().endTime)) animation.finish();
            }
            const visible = id => w.getComputedStyle(d.getElementById(id)).display !== 'none';
            const bounds = () => {
                const r = d.getElementById('ch-panel').getBoundingClientRect();
                assert(r.left >= -1 && r.top >= -1 && r.right <= width + 1 && r.bottom <= height + 1,
                    `Panel outside ${width}x${height}: ${JSON.stringify(r.toJSON())}`);
            };
            const noOverflow = () => {
                for (const e of d.querySelectorAll('#ch-panel input, #ch-panel select, #ch-panel .control-card')) {
                    if (!e.clientWidth) continue;
                    assert(e.scrollWidth <= e.clientWidth + 2, `Horizontal overflow: ${e.id || e.className}`);
                }
            };
            bounds(); noOverflow();
            const avatar = d.getElementById('ch-avatar-logo');
            assert(avatar && avatar.getAttribute('src').endsWith('/assets/Knight.png'), 'Avatar is not the Knight logo');
            await avatar.decode();
            const trackElement = d.getElementById('ch-eval-bar-track');
            const track = trackElement.getBoundingClientRect();
            const card = d.getElementById('ch-eval-bar-wrapper').getBoundingClientRect();
            assert(track.height >= 8 && track.width >= card.width - 24, 'Evaluation track is compressed');
            const fill = d.getElementById('ch-eval-bar-fill').getBoundingClientRect();
            assert(Math.abs(fill.width - track.width / 2) <= 1, 'Neutral evaluation should fill half the track');
            assert(card.height >= 60, 'Evaluation card is compressed');
            assert(!visible('ch-settings-view'), 'Settings initially visible');
            assert(!visible('ch-bullet-row'), 'Bullet row visible in regular mode');
            for (const id of ['ch-delay-min', 'ch-delay-max', 'ch-full-hints', 'ch-book-info', 'ch-top-arrows']) {
                assert(d.getElementById(id), `Missing control: ${id}`);
            }
            d.getElementById('ch-settings-btn').click();
            await w.loadSettingsView();
            assert(!visible('ch-main-view') && visible('ch-settings-view'), 'Views overlap in settings');
            const settings = d.querySelector('.settings-scroll-box');
            settings.scrollTop = settings.scrollHeight;
            assert(settings.scrollTop > 0, 'Settings cannot scroll to bottom');
            assert(d.getElementById('btn-reset-all').getBoundingClientRect().bottom <= d.getElementById('ch-panel').getBoundingClientRect().bottom + 1,
                'Settings bottom is clipped');
            bounds(); noOverflow();
            d.getElementById('kch-theme-light').click();
            assert(d.getElementById('ch-root').classList.contains('light-theme'), 'Light theme not applied');
            d.getElementById('kch-theme-dark').click();
            const language = d.getElementById('set-lang');
            language.value = lang === 'ru' ? 'en' : 'ru';
            language.dispatchEvent(new w.Event('change'));
            // The language handler awaits storage and rebuilds the full panel.
            await new Promise(resolve => requestAnimationFrame(resolve));
            assert(visible('ch-settings-view') && !visible('ch-main-view'), 'Language change loses settings screen');
            await w.loadSettingsView();
            d.getElementById('ch-settings-back').click();
            for (let n = 0; n < 10; n++) {
                w.switchView('ch-main-view', 'ch-settings-view');
                w.switchView('ch-settings-view', 'ch-main-view');
            }
            assert(visible('ch-main-view') && !visible('ch-settings-view'), 'Fast switching leaves wrong view');
            for (const [tab, target] of [['analysis', 'ch-analysis-panel'], ['developer', 'ch-developer-panel'], ['regular', 'ch-normal-controls']]) {
                w.switchTab(tab);
                assert(visible(target), `${tab} view not visible`);
            }
            d.getElementById('tab-mode-rage').click();
            assert(visible('ch-bullet-row'), 'Rage bullet row hidden');
            assert(d.getElementById('ch-avatar-logo').src === avatar.src, 'Rage mode replaced the Knight logo');
            d.getElementById('tab-mode-regular').click();
            assert(!visible('ch-bullet-row'), 'Regular bullet row not hidden');
            if (width === 1000 && height === 700) {
                const fens = [
                    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
                    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
                    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2'
                ];
                w.chessHelperEngine.getFensFromController = () => fens;
                w.chessHelperEngine.analyze = async fen => ({ best: fen === fens[0] ? 'e2e4' : 'e7e5', eval: 0 });
                d.getElementById('tab-mode-analysis').click();
                const start = d.getElementById('ch-start-analysis-btn');
                start.click();
                for (let tries = 0; start.disabled && tries < 120; tries++) await new Promise(resolve => requestAnimationFrame(resolve));
                assert(visible('ch-analysis-results'), 'Review did not show results');
                for (const side of ['white', 'black']) {
                    assert(d.getElementById(`ch-acc-${side}`).textContent === '100%', `${side} accuracy missing`);
                    assert(d.getElementById(`ch-elo-${side}`).textContent === '—', `${side} Elo shown for one move`);
                }
                const moves = d.getElementById('ch-analysis-moves-list').textContent;
                assert(moves.includes('E2E4') && moves.includes('E7E5'), 'Review did not show the played moves');
                const rows = d.querySelectorAll('.kr-move');
                assert(rows.length === 2, 'Review should have two moves');
                rows[1].click();
                assert(d.querySelector('#ch-diagram svg').getAttribute('aria-label') === 'e7e5', 'Move did not update diagram');
                d.getElementById('ch-prev').click();
                assert(rows[0].getAttribute('aria-current') === 'step', 'Previous did not update selection');
                d.getElementById('ch-pgn-toggle').click();
                d.getElementById('ch-pgn').value = '1. e5';
                start.click();
                assert(!visible('ch-analysis-results'), 'Invalid PGN left stale analysis visible');
                d.getElementById('tab-mode-regular').click();
            }
            const auto = d.getElementById('ch-auto-hints');
            auto.click();
            assert(auto.checked && d.getElementById('ch-bubble').classList.contains('ch-guiding'), 'Auto hints status missing');
            w.closePanel();
            assert(d.getElementById('ch-panel').inert && auto.checked, 'Panel close changed auto hints');
            assert(!/Shadow Fiend|Mute Victory|Mute Greeting|Отключить звук|Музыка SF/i.test(d.getElementById('ch-root').textContent), 'Removed settings present');
            assert(w.fixtureMessages.length === 0, 'UI emitted sound/network messages');
            assert(w.fixtureErrors.length === 0, w.fixtureErrors.join('\n'));
            results.push({ width, height, lang, passed: true });
        } catch (error) {
            results.push({ width, height, lang, passed: false, error: error.message });
        } finally {
            frame.remove();
        }
    }
    return results;
};
