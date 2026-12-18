window.chessHelperIntervals = {
    intervals: new Map(),
    register(id, fn, ms) {
        this.clear(id);
        const tid = setInterval(fn, ms);
        this.intervals.set(id, tid);
        return tid;
    },
    clear(id) {
        if (this.intervals.has(id)) {
            clearInterval(this.intervals.get(id));
            this.intervals.delete(id);
        }
    },
    clearAll() {
        for (const [id, tid] of this.intervals.entries()) {
            clearInterval(tid);
        }
        this.intervals.clear();
    },
    count() {
        return this.intervals.size;
    }
};

(() => {
    const PIECE_MAP = {
        'wp':'P','wn':'N','wb':'B','wr':'R','wq':'Q','wk':'K',
        'bp':'p','bn':'n','bb':'b','br':'r','bq':'q','bk':'k'
    };
    const FILE_NUM = {'a':1,'b':2,'c':3,'d':4,'e':5,'f':6,'g':7,'h':8};

    let lastGameId = '';
    let lastPlayersKey = '';
    let localGameId = `local:${crypto.randomUUID()}`;

    function getPlayerUsernames() {
        let bottomUser = '';
        let topUser = '';
        try {
            const bottomSelectors = [
                '.player-bottom [data-username]',
                '.board-layout-bottom [data-username]',
                '.player-bottom .user-username-component',
                '.board-layout-bottom .user-username-component',
                '.player-bottom .user-username',
                '.board-layout-bottom .user-username',
                '.player-bottom .username',
                '.board-layout-bottom .username',
                '.player-bottom .user-tagline-username',
                '.board-layout-bottom .user-tagline-username'
            ];
            for (const sel of bottomSelectors) {
                const el = document.querySelector(sel);
                if (el) {
                    bottomUser = el.getAttribute('data-username') || el.textContent.trim();
                    if (bottomUser) break;
                }
            }

            const topSelectors = [
                '.player-top [data-username]',
                '.board-layout-top [data-username]',
                '.player-top .user-username-component',
                '.board-layout-top .user-username-component',
                '.player-top .user-username',
                '.board-layout-top .user-username',
                '.player-top .username',
                '.board-layout-top .username',
                '.player-top .user-tagline-username',
                '.board-layout-top .user-tagline-username'
            ];
            for (const sel of topSelectors) {
                const el = document.querySelector(sel);
                if (el) {
                    topUser = el.getAttribute('data-username') || el.textContent.trim();
                    if (topUser) break;
                }
            }
        } catch (_) {}
        return { bottomUser, topUser };
    }

    function getFensFromController() {
        const b = board();
        if (!b) return null;

        const paths = [
            () => b.game?.getFens?.(),
            () => b.game?.getFensHistory?.(),
            () => b.controller?.game?.getFens?.(),
            () => b.controller?.game?.getFensHistory?.(),
            () => b.controller?.getFens?.(),
            () => b.controller?.getFensHistory?.(),
            () => b.game?.plies?.map(p => p.fen),
            () => b.controller?.game?.plies?.map(p => p.fen),
            () => b.controller?.plies?.map(p => p.fen),
            () => b.game?.getHistory?.()?.map(h => h.fen),
            () => b.controller?.game?.getHistory?.()?.map(h => h.fen),
            () => b.controller?.getHistory?.()?.map(h => h.fen),
            () => b.game?.moveList?.map(m => m.fen),
            () => b.controller?.game?.moveList?.map(m => m.fen),
            () => b.controller?.moveList?.map(m => m.fen),
            () => b.game?.history?.map(h => h.fen),
            () => b.controller?.game?.history?.map(h => h.fen),
            () => b.controller?.history?.map(h => h.fen),
            () => b.game?.getPlies?.()?.map(p => p.fen),
            () => b.controller?.game?.getPlies?.()?.map(p => p.fen),
            () => b.controller?.getPlies?.()?.map(p => p.fen),
            () => b.game?.moveHistory?.map(m => m.fen),
            () => b.controller?.game?.moveHistory?.map(m => m.fen),
            () => b.controller?.moveHistory?.map(m => m.fen)
        ];

        for (const getFens of paths) {
            try {
                const res = getFens();
                if (Array.isArray(res) && res.length >= 2) {
                    const validFens = res.filter(f => typeof f === 'string' && f.includes('/'));
                    if (validFens.length >= 2) {
                        console.log(`[ch:engine] Extracted ${validFens.length} FENs directly from board controller!`);
                        return validFens;
                    }
                }
            } catch (_) {}
        }
        return null;
    }

    function getGameId() {
        try {
            const match = window.location.pathname.match(/^\/game\/(live|daily|computer)\/(\d+)(?:\/|$)/);
            if (match) return `${match[1]}:${match[2]}`;

            const boardEl = board();
            if (boardEl) {
                const id = boardEl.getAttribute('data-game-id') || boardEl.getAttribute('data-gameid');
                if (/^\d+$/.test(id || '')) {
                    const type = window.location.pathname.includes('computer') ? 'computer'
                        : window.location.pathname.includes('daily') ? 'daily' : 'live';
                    return `${type}:${id}`;
                }
            }
        } catch (_) {}
        return '';
    }

    function getPlayersKey() {
        const { bottomUser, topUser } = getPlayerUsernames();
        if (bottomUser || topUser) {
            return `${bottomUser}:${topUser}`;
        }
        return '';
    }

    async function checkNewGame() {
        const currentGameId = getGameId();
        const currentPlayersKey = getPlayersKey();

        let changed = false;
        if (lastGameId && currentGameId !== lastGameId) {
            console.log(`[ch:engine] New game detected by ID change: ${lastGameId} -> ${currentGameId}`);
            lastGameId = currentGameId;
            lastPlayersKey = currentPlayersKey;
            changed = true;
        } else if (!currentGameId && currentPlayersKey && lastPlayersKey && currentPlayersKey !== lastPlayersKey) {
            console.log(`[ch:engine] New game detected by players change: ${lastPlayersKey} -> ${currentPlayersKey}`);
            lastPlayersKey = currentPlayersKey;
            lastGameId = currentGameId;
            changed = true;
        } else {
            if (currentGameId && !lastGameId) {
                lastGameId = currentGameId;
            }
            if (currentPlayersKey && !lastPlayersKey) {
                lastPlayersKey = currentPlayersKey;
            }
        }

        if (changed) {
            localGameId = `local:${crypto.randomUUID()}`;
            gameOverObservation = null;
            window.chessHelperGameFENs = [];
            try {
                if (currentGameId) await chrome.storage.local.set({ gameFens: [], gameId: currentGameId });
            } catch (_) {}
            window.chessHelperEngine?.reset();
        }
    }

    const cfg = {
        elo: 1500,
        lookupOpenings: false,
        bulletMode: false,
        mouseSpeed: 1.0,
        thinkVariance: 1.0,
        ...KnightAnalysis.settings()
    };

    let state = {
        moves: 0,
        halfMoves: 0,
        eval: 0,
        justBlundered: false,
        lastWasCapture: false,
        quickMoveStreak: 0,
        thinking: false,
        lastMove: null,
        distractionTriggeredThisGame: false
    };

    const sleep  = ms => new Promise(r => setTimeout(r, ms));
    const rnd    = (a, b) => a + Math.random() * (b - a);

    function board() {
        return document.querySelector('wc-chess-board')
            || document.querySelector('.board')
            || document.querySelector('chess-board');
    }

    function myColor() {
        const b = board();
        return b?.classList.contains('flipped') ? 'b' : 'w';
    }

    function activeColor() {
        const b = board();
        if (!b) return 'w';

        const highlights = b.querySelectorAll('.highlight');
        for (const hl of highlights) {
            const cls = Array.from(hl.classList).find(c => c.startsWith('square-'));
            if (!cls) continue;

            const parts = cls.split('-');
            let sqSelector = '';
            if (parts.length === 3) {
                sqSelector = `.piece.square-${parts[1]}-${parts[2]}`;
            } else if (parts.length === 2) {
                sqSelector = `.piece.square-${parts[1]}`;
            }

            if (!sqSelector) continue;
            const piece = b.querySelector(sqSelector);
            if (!piece) continue;

            const pc = Array.from(piece.classList);
            if (pc.some(c => c.startsWith('w'))) return 'b';
            if (pc.some(c => c.startsWith('b'))) return 'w';
        }
        return 'w';
    }

    function getFENFromController() {
        const b = board();
        if (!b) return null;
        const paths = [
            () => b.game?.getFEN?.(),
            () => b.controller?.game?.getFEN?.(),
            () => b.controller?.getFEN?.(),
            () => b.game?.getFens?.().slice(-1)[0],
            () => b.controller?.game?.getFens?.().slice(-1)[0],
            () => b.controller?.getFens?.().slice(-1)[0]
        ];
        for (const p of paths) {
            try {
                const res = p();
                if (KnightAnalysis.validFen(res)) return res;
            } catch (_) {}
        }
        return null;
    }

    function getFEN() {
        const controllerFen = getFENFromController();
        if (controllerFen) return controllerFen;

        const b = board();
        if (!b) return null;
        const pieces = b.querySelectorAll('.piece');
        if (!pieces.length) return null;

        const grid = Array(8).fill(null).map(() => Array(8).fill(null));
        pieces.forEach(p => {
            const cls  = Array.from(p.classList);
            const type = cls.find(c => PIECE_MAP[c]);
            const sq   = cls.find(c => c.startsWith('square-'));
            if (type && sq) {
                const parts = sq.split('-');
                let x, y;
                if (parts.length === 3) {
                    x = parseInt(parts[1]);
                    y = parseInt(parts[2]);
                } else if (parts.length === 2) {
                    const val = parts[1];
                    x = parseInt(val[0]);
                    y = parseInt(val[1]);
                }
                if (!isNaN(x) && !isNaN(y) && x >= 1 && x <= 8 && y >= 1 && y <= 8) {
                    grid[8 - y][x - 1] = PIECE_MAP[type];
                }
            }
        });

        const rows = grid.map(row => {
            let s = '', e = 0;
            for (const cell of row) {
                if (!cell) { e++; }
                else { if (e) { s += e; e = 0; } s += cell; }
            }
            return s + (e || '');
        });

        // Best-effort castling rights derived from the static board. Far more
        // accurate than the old hard-coded "KQkq": a side only keeps a right if
        // its king is still on its home square and the matching rook is present.
        // (grid[0] = rank 8, grid[7] = rank 1; file a..h = index 0..7.)
        let castling = '';
        if (grid[7][4] === 'K') {
            if (grid[7][7] === 'R') castling += 'K';
            if (grid[7][0] === 'R') castling += 'Q';
        }
        if (grid[0][4] === 'k') {
            if (grid[0][7] === 'r') castling += 'k';
            if (grid[0][0] === 'r') castling += 'q';
        }
        if (!castling) castling = '-';

        const position = rows.join('/');
        const last = window.chessHelperGameFENs?.at(-1);
        if (last?.split(' ')[0] === position) return last;
        // A selected square can mask the last-move highlights. Prefer a legal
        // transition from the previous position, including the first double push.
        if (last) {
            const turn = last.split(' ')[1] === 'w' ? 'b' : 'w';
            const move = KnightStudy.advance(last, `${position} ${turn} ${castling} - 0 1`);
            if (move) return move.after;
        }
        return `${position} ${activeColor()} ${castling} - 0 1`;
    }

    function squareRect(sq) {
        const b = board();
        if (!b) return null;
        const r    = b.getBoundingClientRect();
        const size = r.width / 8;
        const flip = b.classList.contains('flipped');
        const f    = FILE_NUM[sq[0]], rk = parseInt(sq[1]);
        const x    = (flip ? 8 - f : f - 1) * size;
        const y    = (flip ? rk - 1 : 8 - rk) * size;
        return { centerX: r.left + x + size / 2, centerY: r.top + y + size / 2, size };
    }


    function pieceAt(sq) {
        const b = board();
        if (!b) return null;
        const f = FILE_NUM[sq[0]];
        const r = sq[1];
        return b.querySelector(`.piece.square-${f}${r}`) || b.querySelector(`.piece.square-${f}-${r}`);
    }

    function myPieceAt(sq) {
        const el = pieceAt(sq);
        if (!el) return false;
        return ['p','n','b','r','q','k'].some(t => el.classList.contains(`${myColor()}${t}`));
    }

    function oppPieceAt(sq) {
        const el = pieceAt(sq);
        if (!el) return false;
        const opp = myColor() === 'w' ? 'b' : 'w';
        return ['p','n','b','r','q','k'].some(t => el.classList.contains(`${opp}${t}`));
    }

    function pieceCount(fen) {
        return (fen.split(' ')[0].match(/[a-zA-Z]/g) || []).length;
    }

    function gamePhase(fen) {
        if (!fen) return 'middlegame';
        const n = pieceCount(fen);
        if (n >= 28) return 'opening';
        if (n >= 14) return 'middlegame';
        return 'endgame';
    }

    const engineCache  = new Map();
    let analysisGeneration = 0;

    const pendingAnalyses = new Map();

    chrome.runtime.onMessage.addListener((message, sender) => {
        if (sender && sender.id && sender.id !== chrome.runtime.id) return;
        if (message.type === 'ANALYSIS_RESULT') {
            const { requestId, data } = message;
            if (pendingAnalyses.has(requestId)) {
                const { resolve } = pendingAnalyses.get(requestId);
                pendingAnalyses.delete(requestId);
                resolve(data);
            }
        }
    });

    // Single Stockfish request. Resolves with {result, searchTime}.
    // On timeout returns an explicit error sentinel so the caller can retry
    // instead of silently treating a failed search as an equal (0.0) evaluation.
    async function analyzeOnce(fen, depth, lines, elo) {
        const requestId = `${Date.now()}-${Math.random()}`;
        const promise = new Promise((resolve) => {
            pendingAnalyses.set(requestId, { resolve });
        });

        const safetyTimeout = setTimeout(() => {
            if (pendingAnalyses.has(requestId)) {
                const { resolve } = pendingAnalyses.get(requestId);
                pendingAnalyses.delete(requestId);
                resolve({ error: true, eval: 0, mate: null, best: null });
            }
        }, 25000);

        const startTime = performance.now();
        try {
            chrome.runtime.sendMessage({
                target: 'background',
                type: 'ANALYZE',
                fen,
                depth, lines, elo,
                requestId
            }).catch(() => {
                const pending = pendingAnalyses.get(requestId);
                pendingAnalyses.delete(requestId);
                pending?.resolve({ error: true, best: null, moves: [] });
            });
        } catch (e) {
            // Messaging can throw synchronously (e.g. "Extension context
            // invalidated" after an update/reload). Without this guard the
            // awaited promise below would hang until the safety timeout, leaving
            // the "Analyzing" spinner stuck. Resolve immediately as an error.
            clearTimeout(safetyTimeout);
            if (pendingAnalyses.has(requestId)) pendingAnalyses.delete(requestId);
            return {
                result: { error: true, eval: 0, mate: null, best: null },
                searchTime: Math.round(performance.now() - startTime)
            };
        }

        const result = await promise;
        clearTimeout(safetyTimeout);
        return { result, searchTime: Math.round(performance.now() - startTime) };
    }

    async function analyze(fen, depth, tries = 2, lines = 10, elo = null) {
        const generation = analysisGeneration;
        const key = `${fen}|${depth}|${lines}`;
        if (elo === null && engineCache.has(key)) return engineCache.get(key);
        let lastError = null;

        // Real retry loop: a timed-out or superseded search no longer poisons
        // the result. `tries` is now actually honoured.
        for (let attempt = 0; attempt < Math.max(1, tries); attempt++) {
            const { result, searchTime } = await analyzeOnce(fen, depth, lines, elo);
            if (generation !== analysisGeneration) return { error: true, cancelled: true, best: null, moves: [], reason: 'Analysis invalidated' };
            if (result?.cancelled) return result;
            lastError = result;

            if (result && (result.best || result.terminal) && !result.error) {
                if (elo === null) {
                    if (engineCache.size >= 256) engineCache.delete(engineCache.keys().next().value);
                    engineCache.set(key, result);
                }
                try {
                    const stored = await chrome.storage.local.get(['knightEngineStats','appConfig']);
                    const cfg = stored.knightEngineStats || {
                        statAnalyses: stored.appConfig?.statAnalyses || 0,
                        statTotalDepth: stored.appConfig?.statTotalDepth || 0,
                        statTotalSearchTime: stored.appConfig?.statTotalSearchTime || 0
                    };
                    cfg.statAnalyses = (cfg.statAnalyses || 0) + 1;
                    cfg.statTotalSearchTime = (cfg.statTotalSearchTime || 0) + searchTime;
                    cfg.statTotalDepth = (cfg.statTotalDepth || 0) + (result.moves?.[0]?.depth ?? depth);
                    await chrome.storage.local.set({ knightEngineStats: cfg });
                } catch (_) {}
                return result;
            }
        }

        // All attempts failed: surface an error sentinel and do NOT cache it,
        // so a later retry for the same position can still succeed.
        return lastError?.error ? lastError : { error: true, eval: 0, mate: null, best: null };
    }


    function clearCache() {
        analysisGeneration++;
        engineCache.clear();

        window.chessHelperBook?.clearCache();
    }

    async function playMove(move, instant = false) {
        if (!move || !botBoard()) return false;
        const b = board();
        if (!b) return false;

        const from = move.slice(0, 2), to = move.slice(2, 4);
        if (!myPieceAt(from)) return false;

        const fr = squareRect(from), tr = squareRect(to);
        if (!fr || !tr) return false;

        // Capture flag must be sampled BEFORE the move so the opponent's piece
        // is still visible on the destination square.
        const wasCapture = oppPieceAt(to);

        if (instant || cfg.bulletMode) {
            const elFrom = document.elementFromPoint(fr.centerX, fr.centerY) || b;
            const elTo = document.elementFromPoint(tr.centerX, tr.centerY) || b;

            tap('pointerdown', elFrom, fr.centerX, fr.centerY);
            tap('pointerup', elFrom, fr.centerX, fr.centerY);
            tap('pointerdown', elTo, tr.centerX, tr.centerY);
            tap('pointerup', elTo, tr.centerX, tr.centerY);
        } else {
            const br = b.getBoundingClientRect();
            const sx = br.left + rnd(30, br.width  - 30);
            const sy = br.top  + rnd(30, br.height - 30);

            await moveTo(sx, sy, fr.centerX, fr.centerY, 0);
            await sleep(rnd(18, 50));

            tap('pointerdown', document.elementFromPoint(fr.centerX, fr.centerY) || b, fr.centerX, fr.centerY);
            await sleep(rnd(40, 110));

            await moveTo(fr.centerX, fr.centerY, tr.centerX, tr.centerY, 1);
            await sleep(rnd(12, 40));

            tap('pointerup', document.elementFromPoint(tr.centerX, tr.centerY) || document.body, tr.centerX, tr.centerY);
        }

        if (move.length === 5) await handlePromotion(move[4]);

        state.moves++;
        state.halfMoves++;
        state.lastWasCapture = wasCapture; // sampled before the move (see above)
        state.lastMove = move;

        try {
            const stored = await chrome.storage.local.get(['knightMoveStats','appConfig']);
            const cfg = stored.knightMoveStats || { statMovesPlayed: stored.appConfig?.statMovesPlayed || 0 };
            cfg.statMovesPlayed = (cfg.statMovesPlayed || 0) + 1;
            await chrome.storage.local.set({ knightMoveStats: cfg });
        } catch (_) {}

        window.dispatchEvent(new CustomEvent('ch:move', { detail: { move, book: false } }));
        return true;
    }

    async function handlePromotion(piece) {
        const end = Date.now() + 3000;
        let win;
        while (Date.now() < end) {
            win = document.querySelector('.promotion-window, .promotion-popup');
            if (win) break;
            await sleep(50);
        }
        if (!win) return;
        await sleep(rnd(160, 380));

        const p   = piece.toLowerCase();
        const col = myColor();
        let btn   = win.querySelector(`.promotion-piece.${col}${p}`)
                 || win.querySelector(`.promotion-piece.w${p}`)
                 || win.querySelector(`.promotion-piece.b${p}`);
        if (!btn) {
            const all = win.querySelectorAll('.promotion-piece');
            btn = all[{ q:0, n:1, r:2, b:3 }[p] ?? 0];
        }
        if (!btn) return;

        const r  = btn.getBoundingClientRect();
        const bx = r.left + r.width/2, by = r.top + r.height/2;
        const wr = win.getBoundingClientRect();
        await moveTo(wr.left + rnd(0, wr.width), wr.top + rnd(0, wr.height), bx, by, 0);
        await sleep(rnd(45, 110));
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: bx, clientY: by }));
        await sleep(rnd(25, 60));
        btn.dispatchEvent(new PointerEvent('pointerup',   { bubbles: true, clientX: bx, clientY: by }));
        btn.dispatchEvent(new MouseEvent('click',         { bubbles: true }));
    }

    let running  = false;
    let runGeneration = 0;
    let lastFen  = '';
    let watchdog = 0;

    window.chessHelperIntervals.register('watchdog', () => {
        if (running && Date.now() - watchdog > 180000) {
            runGeneration++;
            running = false; lastFen = '';
            notify('watchdog reset');
        }
    }, 5000);

    function notify(msg) {
        if (window.chessHelper?.debug) console.log(`[ch:engine] ${msg}`);
    }

    function botBoard() {
        return KnightStudy.studyMode(window.location.pathname, false) === 'bot';
    }

    async function tick() {
        if (!window.chessHelper?.autoPlay || running || !botBoard()) return;
        running = true;
        const generation = runGeneration;

        const fen = getFEN();
        if (!KnightAnalysis.validFen(fen)) {
            running = false;
            return;
        }

        const turn = fen.split(' ')[1];
        const me   = myColor();

        if (turn !== me) {
            lastFen = '';
            running = false;
            return;
        }
        if (fen === lastFen) {
            running = false;
            return;
        }

        await sleep(12);
        if (generation !== runGeneration) return;
        const stableFen = getFEN();
        if (stableFen !== fen) {
            running = false;
            setTimeout(tick, 5);
            return;
        }

        watchdog = Date.now();
        lastFen  = stableFen;

        try {
            state.thinking = true;
            window.dispatchEvent(new CustomEvent('ch:thinking', { detail: true }));

            // Opening names are informational only. The native Elo selection always wins.
            if (cfg.lookupOpenings && gamePhase(stableFen) === 'opening') {
                window.chessHelperBook?.getMove(stableFen);
            }
            const engine = await analyze(stableFen, 10, 2, 3, cfg.elo);
            if (generation !== runGeneration) return;
            state.depth = engine.moves?.[0]?.depth || 0;

            if (!engine?.best) {
                if (engine?.terminal) return;
                lastFen = '';
                setTimeout(tick, 1000);
                return;
            }

            const move = engine.best;
            state.bestMove = move;
            state.eval = engine.scored === false ? null : engine.eval;
            const wait = KnightAnalysis.sampleDelay(cfg);
            if (wait > 0) {
                await sleep(wait);
            }

            if (generation !== runGeneration) return;
            if (getFEN() !== fen || !window.chessHelper.autoPlay || !botBoard()) { lastFen = ''; return; }
            await playMove(move, cfg.bulletMode);

        } catch (err) {
            console.error('[ch:engine]', err);
            lastFen = '';
        } finally {
            if (generation === runGeneration) {
                running = false;
                state.thinking = false;
                window.dispatchEvent(new CustomEvent('ch:thinking', { detail: false }));
            }
        }
    }

    const resultModalSelector = '.game-over-modal-container, .board-modal-modal, .game-over-dialog, .game-over-modal, [data-behavior="game-over-modal"], [data-testid="game-over-modal"]';
    const startPosition = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
    let gameOverObservation = null;

    function resultModal() {
        const visible = el => el.offsetWidth > 0 && el.offsetHeight > 0;
        return [...document.querySelectorAll(resultModalSelector)].find(visible)
            || [...document.querySelectorAll('.game-over-header-title, [data-testid="game-over-title"]')].find(visible);
    }

    function checkGameOver() {
        if (!/^\/(?:game\/(?:live|daily|computer)\/\d+|play(?:\/(?:computer|online))?)(?:\/|$)/.test(window.location.pathname)) return;
        const modal = resultModal();
        if (!modal) return;
        const siteId = getGameId();
        const gameId = siteId || localGameId;
        if (!siteId && (window.chessHelperGameFENs?.length ?? 0) < 2) return;
        const text = modal.textContent;
        if (gameOverObservation?.gameId !== gameId || gameOverObservation.modal !== modal || gameOverObservation.text !== text) {
            gameOverObservation = { gameId, modal, text, since: Date.now(), sent: false };
        }
        if (gameOverObservation.sent || Date.now() - gameOverObservation.since < 500) return;
        gameOverObservation.sent = true;
        window.dispatchEvent(new CustomEvent('ch:gameover', { detail: { modal, gameId, color: myColor() } }));
    }

    async function recordFEN(fen) {
        if (!KnightAnalysis.validFen(fen)) return;
        const previous = window.chessHelperGameFENs || [];
        const [pieces, turn] = fen.split(' ');
        const gameId = getGameId();
        const starting = pieces === startPosition && turn === 'w';
        if (starting && previous.length > 1) {
            if (gameId || !gameOverObservation?.sent || resultModal()) return;
            localGameId = `local:${crypto.randomUUID()}`;
            gameOverObservation = null;
            window.chessHelperEngine?.reset();
        } else if (previous.at(-1)?.split(' ').slice(0, 2).join(' ') === `${pieces} ${turn}`) return;

        const history = starting ? [fen] : [...previous.slice(-1000), fen];
        window.chessHelperGameFENs = history;
        // A practice board without a site ID belongs to this tab only.
        if (gameId) {
            try { await chrome.storage.local.set({ gameFens: history, gameId }); } catch (_) {}
        }
    }

    let observerTimeout = null;
    const observer = new MutationObserver(() => { 
        if (observerTimeout) clearTimeout(observerTimeout);
        observerTimeout = setTimeout(() => {
            checkNewGame();
            checkGameOver();
            recordFEN(getFEN());
            if (window.chessHelper?.autoPlay) tick(); 
        }, 50);
    });

    let lastObservedBoard = null;
    let observerInterval = null;
    function attachObserver() {
        if (observerInterval) return;
        observerInterval = window.chessHelperIntervals.register('observer', () => {
            const b = board();
            if (b) {
                if (b !== lastObservedBoard) {
                    try { observer.disconnect(); } catch (_) {}
                    observer.observe(b, { childList: true, subtree: true, attributes: true });
                    lastObservedBoard = b;
                }
            } else if (lastObservedBoard) {
                try { observer.disconnect(); } catch (_) {}
                lastObservedBoard = null;
            }
        }, 1000);
    }

    async function loadConfigOnStartup() {
        try {
            const stored = await chrome.storage.local.get(['appConfig']);
            if (stored && stored.appConfig) {
                window.chessHelperEngine?.updateConfig({
                    lookupOpenings: stored.appConfig.lookupOpenings === true,
                    mouseSpeed: stored.appConfig.mouseSpeed,
                    thinkVariance: stored.appConfig.thinkVariance,
                    bulletMode: stored.appConfig.bulletMode,
                    ...KnightAnalysis.settings(stored.appConfig)
                });
                if (stored.appConfig.elo) {
                    window.chessHelperEngine?.setElo(KnightAnalysis.levels(stored.appConfig).elo);
                }
            }
        } catch (_) {}
    }

    async function init() {
        try {

            const currentGameId = getGameId();
            const res = await chrome.storage.local.get(['gameFens', 'gameId']);
            if (currentGameId && res.gameId === currentGameId && Array.isArray(res.gameFens)) {
                window.chessHelperGameFENs = res.gameFens;
            } else {
                window.chessHelperGameFENs = [];
                if (currentGameId) await chrome.storage.local.set({ gameFens: [], gameId: currentGameId });
            }
            console.log('[ch:engine] Loaded FEN history:', window.chessHelperGameFENs.length);


            lastGameId = currentGameId;
            lastPlayersKey = getPlayersKey();


            await loadConfigOnStartup();


            attachObserver();


            window.chessHelperIntervals.register('game_tick', () => { 
                checkNewGame();
                checkGameOver();
                recordFEN(getFEN());
                if (window.chessHelper?.autoPlay) tick(); 
            }, 200);

        } catch (e) {
            console.error('[ch:engine] Initialization exception:', e);
        }
    }

    init();

    window.chessHelperEngine = {
        trigger() { if (running) return; lastFen = ''; tick(); },
        cancelPendingMove() {
            runGeneration++;
            running = false;
            lastFen = '';

            state.thinking = false;
            window.dispatchEvent(new CustomEvent('ch:thinking', { detail: false }));
        },
        analyze,
        getFEN,
        myColor,
        getFensFromController,

        async hint(fen, fullStrength = false) {
            const target = fullStrength ? null : cfg.elo;
            const result = await analyze(fen, 10, 2, 3, target);
            if (target !== null && target !== cfg.elo) return { error: true, cancelled: true };
            return { ...result, fen };
        },

        setElo(value) {
            const level = KnightAnalysis.elo(value);
            if (level === cfg.elo) return;
            cfg.elo = level;
            // Do not play a delayed answer calculated at the previous level.
            if (window.chessHelper?.autoPlay) this.cancelPendingMove();
        },

        updateConfig(newConfig) {
            Object.assign(cfg, newConfig);
            Object.assign(cfg, KnightAnalysis.settings(cfg));
            // Analysis is keyed by position and depth. Saving UI preferences
            // must not cancel an in-progress review or discard its results.
        },

        async playInstant(move) {
            running = true;
            try {
                await playMove(move, true);
            } catch (e) {
                console.error('[ch:engine] playInstant failure: ', e);
            } finally {
                running = false;
            }
        },

        getState: () => ({ ...state, elo: cfg.elo, phase: gamePhase(getFEN() || ''), queueSize: pendingAnalyses.size }),

        reset() {
            runGeneration++;
            state = { moves: 0, halfMoves: 0, eval: 0, justBlundered: false, lastWasCapture: false, quickMoveStreak: 0, thinking: false, lastMove: null, distractionTriggeredThisGame: false, depth: 0, bestMove: null };
            running = false; lastFen = '';
            clearCache();
            for (const pending of pendingAnalyses.values()) pending.resolve({ error: true, best: null, moves: [] });
            pendingAnalyses.clear();
            window.dispatchEvent(new CustomEvent('ch:reset'));
        },
    };
})();
