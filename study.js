/* Legal game reconstruction and study helpers. No site or engine side effects. */
(function (scope) {
    'use strict';
    const { Chess } = scope.KnightChess;
    const A = scope.KnightAnalysis;

    function readPGN(text, requireFinished) {
        if (typeof text !== 'string' || !text.trim() || text.length > 100000) throw Error('Invalid PGN length');
        const game = new Chess();
        game.loadPgn(text.trim());
        // A declared result also covers resignation, agreed draws and flag-fall.
        // Do not infer completion from an analysis URL, a site modal, a player
        // name or a single FEN. We do not authenticate user-supplied PGNs.
        if (requireFinished) {
            const declared = game.getHeaders().Result || '*';
            const terminal = game.isCheckmate() ? (game.turn() === 'w' ? '0-1' : '1-0')
                : game.isStalemate() || game.isInsufficientMaterial() ? '1/2-1/2' : null;
            if (terminal && declared !== '*' && terminal !== declared) throw Error('Contradictory result');
            if (!terminal && !['1-0', '0-1', '1/2-1/2'].includes(declared)) throw Error('Game is not finished');
        }
        const history = game.history({ verbose: true });
        if (!history.length || history.length > 1000) throw Error('Expected one game');
        return [history[0].before, ...history.map(m => m.after)];
    }

    const fromPGN = text => readPGN(text, false);
    const fromFinishedPGN = text => readPGN(text, true);

    function play(game, uci) {
        if (!A.MOVE.test(uci)) throw Error('Invalid move');
        return game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    }

    // Rebuild move counters, en passant and irreversible castling rights from legal moves.
    // A board scrub, capture animation or dropped frame must never become a graded move.
    function advance(before, after) {
        const uci = A.playedMove(before, after);
        if (!uci) return null;
        try {
            const game = new Chess(before);
            const move = play(game, uci);
            return A.positionKey(move.after) === A.positionKey(after) ? move : null;
        } catch { return null; }
    }

    function contiguous(fens) {
        const runs = [];
        let run = [];
        for (const fen of A.reviewPositions(fens)) {
            const move = run.length && advance(run.at(-1), fen);
            if (move) run.push(move.after);
            else {
                if (run.length > 1) runs.push(run);
                run = A.validFen(fen) ? [fen] : [];
            }
        }
        if (run.length > 1) runs.push(run);
        return runs.reduce((best, next) => next.length >= best.length ? next : best, []);
    }

    function variation(fen, result) {
        const game = new Chess(fen);
        const line = result.moves?.find(m => m.move === result.best)?.pv || [result.best];
        const san = [];
        for (const uci of line.slice(0, 6)) {
            try { san.push(play(game, uci).san); } catch { break; }
        }
        return san;
    }

    function grade(before, after, prev, next) {
        const played = advance(before, after);
        if (!played || !prev || !next || prev.error || next.error) return null;
        const review = A.reviewMove(before, after, prev, next);
        if (!review) return null;
        const best = play(new Chess(before), prev.best);
        const number = before.split(' ')[5] + (played.color === 'w' ? '.' : '…');
        return { ...review, san: played.san, number, bestSan: best.san, after,
            alternative: best.after, line: variation(before, prev), reply: variation(after, next),
            beforeScore: prev, score: next };
    }

    function format(score) {
        if (score.mate) return (score.mate < 0 ? '−' : '+') + '#' + (score.terminal ? '' : Math.abs(score.mate));
        if (score.terminal) return '½–½';
        return Number.isFinite(score.eval) ? (score.eval > 0 ? '+' : '') + score.eval.toFixed(2) : '—';
    }

    // Write each ply separately so that repetitions can carry different comments.
    function annotatedPGN(moves, gradeName = grade => grade, source = '') {
        if (!moves.length) throw Error('Empty review');
        const game = new Chess(moves[0].before);
        const headers = game.getHeaders();
        let declared = '*';
        if (source) {
            const original = new Chess();
            original.loadPgn(source);
            declared = original.getHeaders().Result;
        }
        const lines = moves.map(m => {
            const ply = game.move(m.san);
            const prefix = ply.before.split(' ')[5] + (ply.color === 'w' ? '.' : '...');
            const score = m.score.mate ? '#' + (m.score.terminal ? 0 : m.score.mate) : m.score.eval.toFixed(2);
            const grade = gradeName(m.grade).replace(/[{}\r\n]/g, '');
            return `${prefix} ${ply.san} {[%eval ${score}] ${grade}. Stockfish: ${m.line.join(' ')}}`;
        });
        const result = game.isCheckmate() ? (game.turn()==='w'?'0-1':'1-0')
            : game.isStalemate() || game.isInsufficientMaterial() ? '1/2-1/2'
            : ['1-0','0-1','1/2-1/2'].includes(declared) ? declared : '*';
        const tags = { ...headers, Event: 'Knight game review', Result: result, Annotator: 'Knight / Stockfish 19 Lite' };
        const head = Object.entries(tags).map(([k,v]) => `[${k} "${v}"]`).join('\n');
        return head + '\n\n' + lines.join('\n') + '\n' + result + '\n';
    }

    scope.KnightStudy = { annotatedPGN, fromPGN, fromFinishedPGN, advance, contiguous, grade, format };
})(globalThis);
