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

    // Native UCI bounds advertised by the bundled Stockfish 19 Lite.
    function elo(value, fallback = 1500) {
        const n = Number.isFinite(value) ? value : fallback;
        return Math.min(3190, Math.max(1320, Math.round(n / 10) * 10));
    }

    function levels(input = {}) {
        const regularElo = elo(input.regularElo ?? (input.rageMode ? undefined : input.elo));
        const rageElo = elo(input.rageElo ?? (input.rageMode ? input.elo : undefined), 2300);
        return { regularElo, rageElo, elo: input.rageMode ? rageElo : regularElo };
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
        constructor(color, lines = 10) { this.lines = lines; this.color = color; this.depths = new Map(); }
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
            const depth = depths.find(d => this.depths.get(d).size >= this.lines) ?? depths.find(d => this.depths.get(d).has(1));
            const seen = new Set();
            const moves = depth === undefined ? [] : [...this.depths.get(depth).values()].sort((a, b) => a.rank - b.rank)
                .filter(m => !seen.has(m.move) && seen.add(m.move));
            const primary = moves.find(m => m.move === best) || moves[0];
            return { best, eval: primary?.eval ?? 0, mate: primary?.mate ?? null, moves, scored: Boolean(primary) };
        }
    }

    const grades = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];
    const positionKey = fen => typeof fen === 'string' ? fen.split(' ').slice(0, 2).join(' ') : '';

    function reviewPositions(fens) {
        return fens.filter((fen, index) => index === 0 || positionKey(fen) !== positionKey(fens[index - 1]));
    }

    function playedMove(before, after) {
        if (!validFen(before) || !validFen(after)) return null;
        const color = before.split(' ')[1];
        if (after.split(' ')[1] === color) return null;
        const expand = fen => [...fen.split(' ')[0].replace(/\//g, '').replace(/[1-8]/g, n => '.'.repeat(Number(n)))];
        const first = expand(before), next = expand(after);
        const ours = piece => (color === 'w' ? /^[A-Z]$/ : /^[a-z]$/).test(piece);
        const changed = first.map((piece, i) => piece !== next[i] ? i : -1).filter(i => i >= 0);
        const lost = changed.filter(i => ours(first[i]) && !ours(next[i]));
        const gained = changed.filter(i => !ours(first[i]) && ours(next[i]));
        const square = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
        if (changed.length === 4 && lost.length === 2 && gained.length === 2) {
            const king = lost.find(i => first[i].toLowerCase() === 'k');
            const destination = gained.find(i => next[i].toLowerCase() === 'k');
            const rank = color === 'w' ? '1' : '8';
            if (king !== undefined && destination !== undefined && square(king) === `e${rank}`) {
                const file = square(destination)[0];
                const rookFrom = lost.find(i => first[i].toLowerCase() === 'r');
                const rookTo = gained.find(i => next[i].toLowerCase() === 'r');
                if (rookFrom !== undefined && rookTo !== undefined && (
                    (file === 'c' && square(rookFrom) === `a${rank}` && square(rookTo) === `d${rank}`)
                    || (file === 'g' && square(rookFrom) === `h${rank}` && square(rookTo) === `f${rank}`)
                )) return square(king) + square(destination);
            }
            return null;
        }
        if (lost.length !== 1 || gained.length !== 1 || changed.length > 3) return null;
        const [from] = lost, [to] = gained;
        const piece = first[from].toLowerCase(), landed = next[to].toLowerCase();
        if (next[from] !== '.' || first[to].toLowerCase() === 'k') return null;
        if (changed.length === 3) {
            const capture = changed.find(i => i !== from && i !== to);
            const step = color === 'w' ? -8 : 8;
            if (piece !== 'p' || first[to] !== '.' || first[capture] !== (color === 'w' ? 'p' : 'P')
                || next[capture] !== '.' || capture !== to - step || Math.abs(to - from - step) !== 1) return null;
        }
        const promotion = piece === 'p' && /^[qrbn]$/.test(landed) && square(to)[1] === (color === 'w' ? '8' : '1');
        if (piece !== landed && !promotion) return null;
        return square(from) + square(to) + (promotion ? landed : '');
    }

    // Bounded score for grading moves. The sigmoid reduces noise when a game is already decided.
    function expectedPoints(score, color) {
        if (!score || score.error || score.scored === false) return null;
        const sign = color === 'w' ? 1 : -1;
        if (Number.isFinite(score.mate) && score.mate !== 0) return score.mate * sign > 0 ? 1 : 0;
        if (!Number.isFinite(score.eval)) return null;
        return 1 / (1 + Math.exp(-0.7 * score.eval * sign));
    }

    function reviewMove(before, after, previous, current) {
        const move = playedMove(before, after);
        if (!move || !MOVE.test(previous?.best || '')) return null;
        const color = before.split(' ')[1];
        const best = expectedPoints(previous, color);
        const playedScore = current?.terminal ? current : previous.moves?.find(line => line.move === move) || current;
        const played = expectedPoints(playedScore, color);
        if (best === null || played === null) return null;
        const loss = move === previous.best ? 0 : Math.max(0, best - played);
        const grade = move === previous.best || loss <= 0.01 ? 'best' : loss <= 0.035 ? 'excellent'
            : loss <= 0.075 ? 'good' : loss <= 0.14 ? 'inaccuracy' : loss <= 0.24 ? 'mistake' : 'blunder';
        const accuracy = 100 * Math.exp(-4 * loss);
        const informative = best > 0.05 && best < 0.95 && (previous.moves?.length ?? 0) > 1;
        return { move, color, grade, loss, accuracy, informative, score: playedScore, bestMove: previous.best, before };
    }

    function reviewSummary(moves, color) {
        const side = moves.filter(move => move.color === color);
        const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
        const accuracy = side.length ? Math.round(average(side.map(move => move.accuracy))) : null;
        const informative = side.filter(move => move.informative).map(move => move.accuracy);
        // A conservative, uncalibrated estimate from one game. Shrink small samples
        // toward the midpoint and round so the UI does not imply precise ratings.
        const weight = informative.length / (informative.length + 12);
        const elo = informative.length < 10 ? null
            : Math.round((1450 + weight * (average(informative) - 80) * 55) / 100) * 100;
        return { accuracy, elo: elo === null ? null : Math.max(400, Math.min(2800, elo)) };
    }

    scope.KnightAnalysis = { MOVE, elo, levels, validFen, settings, sampleDelay, chooseMove, parseInfo, Variations,
        grades, positionKey, reviewPositions, playedMove, reviewMove, reviewSummary };
})(globalThis);
