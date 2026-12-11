const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../analysis-core.js');
const A = globalThis.KnightAnalysis;

function fixture() {
    const data = { appConfig: { elo: 1500, games: 98, wins: 99, gameHistory: [{ result: 'LOSS' }] } };
    const context = vm.createContext({ window: {}, chrome: { storage: { local: {
        get: async keys => Object.fromEntries(keys.map(key => [key, structuredClone(data[key])])),
        set: async values => Object.assign(data, structuredClone(values))
    } } } });
    vm.runInContext(fs.readFileSync(require.resolve('../stats.js'), 'utf8'), context);
    return { stats: context.window.chessHelperStats, data, context };
}

test('game history only counts known and unique results and leaves engine Elo alone', async () => {
    const { stats, data } = fixture();
    const game = { gameId: 'live:123', color: 'b', result: 'WIN', playerRating: 1650, eloChange: 8 };
    assert.equal((await stats.getStats()).history.length, 0);
    assert.equal(await stats.addGame({ ...game, result: null }), null);
    const [first, duplicate] = await Promise.all([stats.addGame(game), stats.addGame(game)]);
    assert.equal(first.history[0].playerRating, 1650);
    assert.equal(duplicate, null);
    assert.equal(data.knightGameStats.games, 1);
    assert.equal(data.knightGameStats.wins, 1);
    assert.equal(data.appConfig.elo, 1500);
    assert.equal(data.appConfig.gameHistory.length, 1);
});

test('result parsing respects the actual winner and rejects ambiguous text and merged numbers', () => {
    const { stats } = fixture();
    assert.equal(stats.matchResult('White won by resignation', 'b'), 'LOSS');
    assert.equal(stats.matchResult('Black won', 'b'), 'WIN');
    assert.equal(stats.matchResult('Белые победили', 'b'), 'LOSS');
    assert.equal(stats.matchResult('Вы сдались', 'b'), 'LOSS');
    assert.equal(stats.matchResult('Draw by repetition', 'b'), 'DRAW');
    assert.equal(stats.matchResult('1/2–1/2', 'w'), 'DRAW');
    assert.equal(stats.matchResult('Anna won on time', 'w', 'Ann', 'Anna'), 'LOSS');
    assert.equal(stats.matchResult('Annabelle won', 'w', 'Ann', 'Anna'), null);
    assert.equal(stats.matchResult('Game over -8', 'w'), null);
    assert.equal(stats.matchResult('Draw offer', 'w'), null);
    assert.equal(stats.parseRating('1510 (+8)'), null);
    assert.equal(stats.parseRating('1510'), 1510);
    assert.equal(stats.parseRatingChange('−8'), -8);
});

test('reading the modal never picks the other player by row order or username prefix', () => {
    const { context } = fixture();
    const ui = fs.readFileSync(require.resolve('../ui.js'), 'utf8');
    const start = ui.indexOf('function readGameResult(');
    vm.runInContext(ui.slice(start, ui.indexOf('async function onGameOverDetected', start)), context);
    const name = textContent => ({ textContent, getAttribute: () => null });
    const row = (username, rating) => ({ matches: () => false, querySelector: selector => {
        if (selector.startsWith('[data-username]')) return name(username);
        if (selector.startsWith('.user-tag-rating') && rating) return { textContent: rating };
        return null;
    } });
    context.document = { querySelector: selector => selector.startsWith('.player-bottom') ? row('Ann') : row('Anna') };
    const modal = rows => ({ matches: () => false, querySelectorAll: selector => selector.startsWith('.game-over-player')
        ? rows : [{ textContent: 'Black won' }] });
    assert.equal(context.readGameResult(modal([row('Anna', '1700')]), 'w').playerRating, null);
    const result = context.readGameResult(modal([row('Anna', '1700'), row('Ann', '1412')]), 'w');
    assert.equal(result.result, 'LOSS');
    assert.equal(result.playerRating, 1412);
});

test('result detection waits for the current modal and does not emit on each poll', () => {
    const source = fs.readFileSync(require.resolve('../engine.js'), 'utf8');
    const start = source.indexOf('    const resultModalSelector');
    let modal = { offsetWidth: 1, offsetHeight: 1, textContent: 'loading' };
    let now = 0;
    const events = [];
    const location = { pathname: '/game/live/123' };
    const context = vm.createContext({
        window: { location, dispatchEvent: event => events.push(event.detail) },
        document: { querySelectorAll: () => modal ? [modal] : [] },
        getGameId: () => `live:${location.pathname.split('/').at(-1)}`, myColor: () => 'b',
        Date: { now: () => now }, CustomEvent: class { constructor(_, { detail }) { this.detail = detail; } }
    });
    vm.runInContext(source.slice(start, source.indexOf('    async function recordFEN', start)), context);
    context.checkGameOver();
    now = 400;
    modal = { ...modal, textContent: 'Black won' };
    context.checkGameOver();
    now = 800;
    context.checkGameOver();
    assert.equal(events.length, 0);
    now = 1000;
    context.checkGameOver();
    context.checkGameOver();
    assert.equal(events.length, 1);
    assert.equal(events[0].gameId, 'live:123');
    assert.equal(events[0].modal, modal);
    location.pathname = '/analysis';
    now = 2000;
    context.checkGameOver();
    assert.equal(events.length, 1);
});

const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const e4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
const e5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';

test('review grades the played variation against the best move before it and respects both sides', () => {
    const white = A.reviewMove(start, e4, { best: 'd2d4', eval: 0.3, moves: [
        { move: 'd2d4', eval: 0.3 }, { move: 'e2e4', eval: -2 }
    ] }, { eval: 0 });
    assert.equal(white.move, 'e2e4');
    assert.equal(white.grade, 'blunder');
    assert.equal(white.bestMove, 'd2d4');
    const black = A.reviewMove(e4, e5, { best: 'c7c5', eval: -0.2 }, { eval: 2 });
    assert.equal(black.color, 'b');
    assert.equal(black.grade, 'blunder');
    assert.equal(A.reviewMove(e4, e5, { error: true, best: null }, { eval: 2 }), null);
    assert.equal(A.reviewMove(e4, e5, { best: 'c7c5', eval: -0.2 }, { error: true, eval: 0 }), null);
    assert.deepEqual(A.reviewPositions([start, start, e4, e5]), [start, e4, e5]);
});

test('review recognizes castling, en passant and promotion, and skips missing positions', () => {
    assert.equal(A.playedMove('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1',
        '4k3/8/8/8/8/8/8/2KR3R b - - 1 1'), 'e1c1');
    assert.equal(A.playedMove('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2',
        '4k3/8/3P4/8/8/8/8/4K3 b - - 0 2'), 'e5d6');
    assert.equal(A.playedMove('4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
        'N3k3/8/8/8/8/8/8/4K3 b - - 0 1'), 'a7a8n');
    assert.equal(A.playedMove(start, e5), null);
});

test('review Elo is separate for each color and is withheld on short or forced samples', () => {
    const white = { color: 'w', informative: true, accuracy: 98 };
    const black = { color: 'b', informative: true, accuracy: 68 };
    const moves = [...Array(12).fill(white), ...Array(12).fill(black)];
    assert.deepEqual(A.reviewSummary([white], 'b'), { accuracy: null, elo: null });
    assert.equal(A.reviewSummary([white], 'w').elo, null);
    assert.ok(A.reviewSummary(moves, 'w').elo > A.reviewSummary(moves, 'b').elo);
    assert.equal(A.reviewSummary(Array(20).fill({ ...white, informative: false }), 'w').elo, null);
});
