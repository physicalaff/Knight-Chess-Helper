/* A hint is a read-only analysis. It never uses the manual Bullet / playInstant path. */
const KnightHints = (() => {
    let candidate = '', searched = '', generation = 0, board = null;
    let retryAt = 0, failures = 0, lastScore = null, finishedPath = '';
    const status = (ru, en) => {
        const node = $('ch-auto-status');
        const text = appConfig.lang === 'ru' ? ru : en;
        if (node && node.textContent !== text) node.textContent = text;
    };

    function reset() {
        generation++;
        candidate = searched = '';
        failures = retryAt = 0;
        lastScore = null;
        clearMoveArrows();
    }

    function snapshot() {
        if (!appConfig.autoHints || !appConfig.lang) return null;
        if (window.chessHelper.autoPlay || KnightReview.busy() || document.hidden) {
            status('На паузе', 'Paused');
            return null;
        }
        const mode = KnightStudy.studyMode(location.pathname, finishedPath === location.pathname);
        if (!mode) {
            status('Для разбора и игры с ботом', 'For study and bot games');
            return null;
        }
        const b = document.querySelector('wc-chess-board, .board, chess-board');
        const engine = window.chessHelperEngine;
        const fen = b && engine?.getFEN();
        if (!KnightAnalysis.validFen(fen)) {
            status('Жду позицию', 'Waiting for a position');
            return null;
        }
        const side = engine.myColor();
        if (mode === 'bot' && fen.split(' ')[1] !== side) {
            status('Ход бота', 'Bot to move');
            return null;
        }
        return { b, fen, key: [location.pathname, fen, side, appConfig.boardTopThree, appConfig.elo, appConfig.fullHints].join('|') };
    }

    async function tick() {
        const state = snapshot();
        if (!state) {
            if (candidate) reset();
            return;
        }
        const { b, fen, key } = state;
        if (candidate !== key || board !== b) {
            reset();
            candidate = key;
            board = b;
            status('Читаю позицию…', 'Reading position…');
            return; // confirm the position on a second tick, after piece animations
        }
        if (searched === key || Date.now() < retryAt || $('ch-hint-btn')?.disabled) return;
        searched = key;
        const token = ++generation;
        status('Считаю…', 'Analyzing…');
        let result;
        try {
            const level = appConfig.fullHints ? null : KnightAnalysis.elo(appConfig.elo);
            result = await window.chessHelperEngine.analyze(fen, 10, 2, 3, level);
        }
        catch { result = null; }
        if (token !== generation) return;
        const now = snapshot();
        if (now?.key !== key || now.b !== b) return reset();
        if (result?.terminal) {
            status('Партия завершена', 'Game over');
            return;
        }
        if (!result?.best || result.error) {
            status('Нет оценки', 'No evaluation');
            if (++failures <= 2) {
                searched = '';
                retryAt = Date.now() + failures * 1600;
            }
            return;
        }
        lastScore = { fen, result };
        const moves = [result.best, ...(result.moves || []).map(m => m.move)];
        drawMoveArrows(appConfig.boardTopThree ? moves : [result.best], fen, true);
        const label = result.best.slice(0, 2) + ' → ' + result.best.slice(2);
        const prefix = result.targetElo ? 'Elo ' + result.targetElo + ' · ' : '';
        status((prefix || 'Лучший ход  ') + label, (prefix || 'Best move  ') + label);
        syncStats();
    }

    function sync() {
        bubble.classList.toggle('ch-guiding', appConfig.autoHints === true);
        const input = $('ch-auto-hints');
        if (input) input.checked = appConfig.autoHints === true;
        if (!appConfig.autoHints) status('Стрелки после каждого хода', 'Arrows after each move');
        else tick();
    }

    function bind() {
        const input = $('ch-auto-hints');
        input.onchange = () => {
            appConfig.autoHints = input.checked;
            reset();
            sync();
            chrome.storage.local.set({ appConfig });
        };
        sync();
    }
    function finished(detail) {
        if (!detail?.modal) return;
        if (readGameResult(detail?.modal, detail?.color)) finishedPath = location.pathname;
    }
    function newGame() {
        finishedPath = '';
        reset();
    }
    return { tick, bind, reset, newGame, finished, score: fen => lastScore?.fen === fen ? lastScore.result : null };
})();
