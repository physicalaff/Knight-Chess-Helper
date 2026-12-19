/* One serialized UCI session; stopped searches drain before the next starts. */
(function (scope) {
    'use strict';
    class UciWorker {
        constructor(createWorker, timeout = 15000) {
            this.createWorker = createWorker;
            this.timeout = timeout;
            this.worker = null;
            this.active = null;
            this.queued = null;
        }
        analyze(fen, depth, lines = 10, target = null) {
            if (this.closed) return Promise.resolve({ error: true, cancelled: true, best: null, moves: [] });
            return new Promise(resolve => {
                if (!scope.KnightAnalysis.validFen(fen)) {
                    resolve({ error: true, best: null, moves: [] });
                    return;
                }
                const elo = Number.isFinite(target) ? scope.KnightAnalysis.elo(target) : null;
                const request = { fen, elo, lines: lines === 3 ? 3 : 10, depth: Math.max(1, Math.min(30, Math.trunc(Number(depth) || 6))), resolve };
                if (this.active) {
                    this.active.resolve({ error: true, cancelled: true, best: null, moves: [] });
                    this.active.resolve = () => {};
                    this.queued?.resolve({ error: true, cancelled: true, best: null, moves: [] });
                    this.queued = request;
                    if (this.phase === 'search') {
                        this.phase = 'stopping';
                        this.send('stop');
                    }
                } else this.start(request);
            });
        }
        start(request) {
            this.active = request;
            this.variations = new scope.KnightAnalysis.Variations(request.fen.split(' ')[1], request.lines);
            this.timer = setTimeout(() => this.fail('Engine timed out'), this.timeout);
            try {
                if (!this.worker) {
                    const worker = this.createWorker();
                    this.worker = worker;
                    worker.onmessage = event => {
                        if (this.worker !== worker) return;
                        if (typeof event.data !== 'string') return;
                        for (const line of event.data.split(/\r?\n/)) {
                            if (this.worker !== worker) break;
                            this.line(line.trim());
                        }
                    };
                    worker.onerror = () => { if (this.worker === worker) this.fail('Engine worker failed'); };
                    this.phase = 'uci';
                    this.send('uci');
                } else this.ready();
            } catch (error) { this.fail(error.message); }
        }
        ready() {
            this.phase = 'ready';
            // UCI options persist across searches. Review must explicitly release the cap.
            const { elo } = this.active;
            if (!this.send(`setoption name UCI_LimitStrength value ${elo !== null}`)) return;
            if (elo !== null && !this.send(`setoption name UCI_Elo value ${elo}`)) return;
            if (this.send(`setoption name MultiPV value ${this.active.lines}`)) this.send('isready');
        }
        send(command) {
            try { this.worker.postMessage(command); return true; }
            catch (error) { this.fail(error.message); return false; }
        }
        line(line) {
            if (!this.active) return;
            if (line === 'uciok' && this.phase === 'uci') { this.ready(); return; }
            if (line === 'readyok' && this.phase === 'ready') {
                if (this.queued) { this.finish({ error: true, best: null, moves: [] }); return; }
                this.phase = 'search';
                const { fen, depth, elo } = this.active;
                // Give the native skill routine a time budget instead of forcing a shallow depth.
                if (this.send(`position fen ${fen}`)) this.send(elo === null ? `go depth ${depth}` : 'go movetime 900');
                return;
            }
            const terminalScore = /^(?:info depth 0 score )(mate|cp) 0$/.exec(line);
            if (terminalScore && (this.phase === 'search' || this.phase === 'stopping')) {
                // The depth-zero score distinguishes mate from stalemate before bestmove (none).
                // Dispose of the session so a possible late bestmove cannot reach a new search.
                const worker = this.worker;
                this.worker = null;
                try { worker?.terminate(); } catch (_) {}
                const mate = terminalScore[1] === 'mate'
                    ? (this.active.fen.split(' ')[1] === 'w' ? -1 : 1) : null;
                this.finish({ terminal: true, best: null, eval: 0, mate, moves: [], scored: true });
                return;
            }
            if (this.phase === 'stopping') {
                if (line.startsWith('bestmove ')) this.finish({ error: true, cancelled: true, best: null, moves: [] });
                return;
            }
            if (this.phase !== 'search') return;
            this.variations.add(line);
            if (line.startsWith('bestmove ')) this.finish(this.variations.result(line.split(/\s+/)[1]));
        }
        finish(result) {
            clearTimeout(this.timer);
            const request = this.active;
            this.active = null;
            this.phase = 'idle';
            if (request?.elo != null && !result.error) {
                result.targetElo = request.elo;
                // Limited Stockfish can choose a lower-ranked move, even outside MultiPV.
                // Keep the emitted bestmove first without labelling another line as its score.
                const chosen = result.moves?.find(m => m.move === result.best);
                if (result.best && !chosen) result.scored = false;
            }
            request?.resolve(result);
            const next = this.queued;
            this.queued = null;
            if (next) this.start(next);
        }
        // A cancelled or navigated-away review owns its own session. Drop any
        // queued search instead of starting it as part of normal completion.
        close() {
            this.closed = true;
            clearTimeout(this.timer);
            const { worker, active, queued } = this;
            this.worker = this.active = this.queued = null;
            this.phase = 'closed';
            try { worker?.terminate(); } catch (_) {}
            const cancelled = { error: true, cancelled: true, best: null, moves: [] };
            active?.resolve(cancelled);
            queued?.resolve(cancelled);
        }
        fail(reason) {
            const worker = this.worker;
            this.worker = null;
            try { worker?.terminate(); } catch (_) {}
            this.finish({ error: true, reason, best: null, moves: [] });
        }
    }
    scope.KnightUciWorker = UciWorker;
})(globalThis);
