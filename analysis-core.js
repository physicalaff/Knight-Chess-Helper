/* Shared by extension pages, the service worker, and Node tests. */
(function (scope) {
    'use strict';
    const MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

    function validFen(fen) {
        if (typeof fen !== 'string' || fen.length > 200 || /[\r\n]/.test(fen)) return false;
        const parts = fen.split(' ');
        if (parts.length !== 6) return false;
        const [position, turn, castling, ep, halfmove, fullmove] = parts;
        const rows = position.split('/');
        if (rows.length !== 8 || !rows.every(row => /^[prnbqkPRNBQK1-8]+$/.test(row)
            && [...row].reduce((width, token) => width + (/[1-8]/.test(token) ? Number(token) : 1), 0) === 8)) return false;
        if ((position.match(/K/g) || []).length !== 1 || (position.match(/k/g) || []).length !== 1) return false;
        return /^[wb]$/.test(turn) && /^(?:-|K?Q?k?q?)$/.test(castling) && castling !== ''
            && (ep === '-' || (turn === 'w' ? /^[a-h]6$/ : /^[a-h]3$/).test(ep))
            && /^\d{1,9}$/.test(halfmove) && /^[1-9]\d{0,8}$/.test(fullmove);
    }

    function settings(input = {}) {
        const number = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
        const min = Math.max(0, Math.min(60, number(input.autoplayMinSeconds, 0.5)));
        const max = Math.max(min, Math.min(60, number(input.autoplayMaxSeconds, 3)));
        return {
            autoplayMinSeconds: min,
            autoplayMaxSeconds: max,
            randomTopMoves: input.randomTopMoves !== false,
            topMoveCount: Math.max(1, Math.min(10, Math.round(number(input.topMoveCount, 10)))),
            boardTopThree: input.boardTopThree !== false
        };
    }

    function sampleDelay(input, random = Math.random) {
        const s = settings(input);
        return Math.round(1000 * (s.autoplayMinSeconds + random() * (s.autoplayMaxSeconds - s.autoplayMinSeconds)));
    }

    function chooseMove(result, input, random = Math.random) {
        if (!result || result.error || result.terminal) return null;
        const s = settings(input);
        const moves = [...new Set((result.moves || []).map(m => m.move).filter(m => MOVE.test(m)))].slice(0, s.topMoveCount);
        if (!s.randomTopMoves || !moves.length) return MOVE.test(result.best || '') ? result.best : null;
        return moves[Math.min(moves.length - 1, Math.floor(random() * moves.length))];
    }

    function parseInfo(line, color) {
        if (typeof line !== 'string' || !line.startsWith('info ') || /\b(?:lowerbound|upperbound)\b/.test(line)) return null;
        const depth = line.match(/\bdepth (\d+)/);
        const score = line.match(/\bscore (cp|mate) (-?\d+)/);
        const pv = line.match(/\bpv (.+)$/);
        const rank = Number(line.match(/\bmultipv (\d+)/)?.[1] || 1);
        if (!depth || !score || !pv || rank < 1 || rank > 10) return null;
        const moves = pv[1].trim().split(/\s+/).filter(m => MOVE.test(m)).slice(0, 64);
        if (!moves.length) return null;
        const sign = color === 'b' ? -1 : 1;
        return { rank, depth: Number(depth[1]), move: moves[0], pv: moves,
            eval: score[1] === 'cp' ? sign * Number(score[2]) / 100 : 0,
            mate: score[1] === 'mate' ? sign * Number(score[2]) : null };
    }

    class Variations {
        constructor(color) { this.color = color; this.depths = new Map(); }
        add(line) {
            const info = parseInfo(line, this.color);
            if (!info) return;
            if (!this.depths.has(info.depth)) this.depths.set(info.depth, new Map());
            this.depths.get(info.depth).set(info.rank, info);
            if (this.depths.size > 3) this.depths.delete(Math.min(...this.depths.keys()));
        }
        result(best) {
            if (best === '(none)' || best === '0000') return { best: null, eval: 0, mate: null, moves: [], terminal: true };
            if (!MOVE.test(best || '')) return { error: true, best: null, moves: [], reason: 'Invalid bestmove from engine' };
            // Prefer a complete iteration; never mix ranks from different depths.
            const depths = [...this.depths.keys()].sort((a, b) => b - a);
            const depth = depths.find(d => this.depths.get(d).size >= 10) ?? depths.find(d => this.depths.get(d).has(1));
            const seen = new Set();
            const moves = depth === undefined ? [] : [...this.depths.get(depth).values()].sort((a, b) => a.rank - b.rank)
                .filter(m => !seen.has(m.move) && seen.add(m.move));
            const primary = moves.find(m => m.move === best) || moves[0];
            return { best: MOVE.test(best || '') ? best : null, eval: primary?.eval ?? 0,
                mate: primary?.mate ?? null, moves, terminal: best === '(none)' || best === '0000' };
        }
    }

    scope.KnightAnalysis = { MOVE, validFen, settings, sampleDelay, chooseMove, parseInfo, Variations };
})(globalThis);
