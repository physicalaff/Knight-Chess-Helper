const test = require('node:test');
const assert = require('node:assert/strict');
require('../analysis-core.js');
require('../uci-worker.js');
const A = globalThis.KnightAnalysis;
const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('settings normalize invalid, reversed, and extreme delay limits', () => {
    assert.equal(A.settings({ autoplayMinSeconds: NaN }).autoplayMinSeconds, 0.5);
    assert.equal(A.settings({ autoplayMaxSeconds: Infinity }).autoplayMaxSeconds, 3);
    assert.equal(A.settings({ autoplayMinSeconds: -5 }).autoplayMinSeconds, 0);
    assert.equal(A.settings({ autoplayMinSeconds: 9, autoplayMaxSeconds: 2 }).autoplayMaxSeconds, 9);
    assert.equal(A.settings({ autoplayMaxSeconds: 900 }).autoplayMaxSeconds, 60);
});
test('delay samples obey seconds range including fixed and zero values', () => {
    const cfg = { autoplayMinSeconds: 2, autoplayMaxSeconds: 6 };
    assert.equal(A.sampleDelay(cfg, () => 0), 2000);
    assert.equal(A.sampleDelay(cfg, () => 0.5), 4000);
    assert.equal(A.sampleDelay(cfg, () => 1), 6000);
    assert.equal(A.sampleDelay({ autoplayMinSeconds: 0, autoplayMaxSeconds: 0 }), 0);
});
test('top ten selection uses unique valid moves and includes the tenth', () => {
    const moves = ['a2a3', 'a2a4', 'b2b3', 'b2b4', 'c2c3', 'c2c4', 'd2d3', 'd2d4', 'e2e3', 'e2e4'];
    const result = { best: moves[0], moves: moves.map(move => ({ move })) };
    moves.forEach((move, i) => assert.equal(A.chooseMove(result, {}, () => (i + 0.1) / 10), move));
    assert.equal(A.chooseMove(result, { randomTopMoves: false }), moves[0]);
    assert.equal(A.chooseMove({ best: '0000', moves: [] }, {}), null);
    assert.equal(A.chooseMove({ best: 'e2e4', moves: [{ move: 'bad' }] }, {}), 'e2e4');
});
test('MultiPV scores use white perspective, ignore bounds, preserve promotions', () => {
    assert.equal(A.parseInfo('info depth 8 multipv 2 score cp 42 pv e7e5 g1f3', 'b').eval, -0.42);
    assert.equal(A.parseInfo('info depth 8 score mate -3 pv a7a8q', 'b').mate, 3);
    assert.equal(A.parseInfo('info depth 8 score cp 42 lowerbound pv e2e4', 'w'), null);
    assert.equal(A.parseInfo('info string noise', 'w'), null);
});
test('variations never combine depths or let rank ten replace rank one evaluation', () => {
    const v = new A.Variations('w');
    const moves = ['a2a3', 'a2a4', 'b2b3', 'b2b4', 'c2c3', 'c2c4', 'd2d3', 'd2d4', 'e2e3', 'e2e4'];
    moves.forEach((move, i) => v.add(`info depth 5 multipv ${i + 1} score cp ${100 - i} pv ${move}`));
    v.add('info depth 6 multipv 1 score cp 300 pv a2a3');
    const r = v.result('a2a3');
    assert.equal(r.moves.length, 10);
    assert.equal(r.eval, 1);
    assert.ok(r.moves.every(m => m.depth === 5));
    assert.equal(v.result('(none)').terminal, true);
});

function fixture(timeout) {
    const workers = [];
    const engine = new KnightUciWorker(() => {
        const worker = { sent: [], postMessage(line) { this.sent.push(line); }, terminate() { this.dead = true; }, emit(line) { this.onmessage({ data: line }); } };
        workers.push(worker);
        return worker;
    }, timeout);
    return { workers, engine };
}
function ready(worker) { worker.emit('uciok'); worker.emit('readyok'); }

test('UCI handshake waits for readiness before searching', async () => {
    const { engine, workers } = fixture();
    const p = engine.analyze(FEN, 5);
    const w = workers[0];
    assert.deepEqual(w.sent, ['uci']);
    ready(w);
    assert.ok(w.sent.includes('setoption name MultiPV value 10'));
    assert.equal(w.sent.at(-1), 'go depth 5');
    w.emit('info depth 5 score cp 20 pv e2e4\nbestmove e2e4');
    assert.equal((await p).eval, 0.2);
});
test('superseded search drains stale bestmove before new search', async () => {
    const { engine, workers } = fixture();
    const first = engine.analyze(FEN, 5), w = workers[0];
    ready(w);
    const second = engine.analyze(FEN, 6);
    assert.equal((await first).error, true);
    assert.equal(w.sent.at(-1), 'stop');
    w.emit('bestmove a2a3');
    w.emit('readyok');
    w.emit('info depth 6 score cp 50 pv d2d4\nbestmove d2d4');
    assert.equal((await second).best, 'd2d4');
});
test('request replaced during initialization starts only newest search', async () => {
    const { engine, workers } = fixture();
    const first = engine.analyze(FEN, 4), second = engine.analyze(FEN, 7);
    ready(workers[0]);
    workers[0].emit('readyok');
    workers[0].emit('bestmove e2e4');
    assert.equal((await first).error, true);
    assert.equal((await second).best, 'e2e4');
    assert.equal(workers[0].sent.filter(s => s.startsWith('go ')).length, 1);
});
test('timeout rebuilds worker and preserves queued request', async () => {
    const { engine, workers } = fixture(20);
    const first = engine.analyze(FEN, 4);
    ready(workers[0]);
    const second = engine.analyze(FEN, 5);
    assert.equal((await first).error, true);
    // Timer simulates a worker that never flushes its stopped search.
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(workers[0].dead, true);
    assert.equal(workers.length, 2);
    ready(workers[1]);
    workers[1].emit('bestmove e2e4');
    assert.equal((await second).best, 'e2e4');
});
test('invalid FEN fails without creating worker', async () => {
    const { engine, workers } = fixture();
    assert.equal((await engine.analyze(FEN + '\nquit', 5)).error, true);
    assert.equal(workers.length, 0);
});

test('FEN validation rejects malformed ranks, kings, turns and clocks', () => {
    assert.equal(A.validFen(FEN), true);
    for (const invalid of [FEN.replace('rnbqkbnr', 'rnbqkbn'), FEN.replace('KBNR', 'QBNR'),
        FEN.replace(' w ', ' x '), FEN.replace(' - 0 1', ' a3 0 1'), FEN.replace(' 0 1', ' -1 1'),
        FEN.replace(' 0 1', ' 0 0'), '8/8/8/8/8/8/8/8 w - - 0 1']) assert.equal(A.validFen(invalid), false, invalid);
});
test('terminal results discard stale search variations and cannot be selected', () => {
    const variations = new A.Variations('w');
    variations.add('info depth 5 score cp 50 pv e2e4');
    const result = variations.result('0000');
    assert.equal(result.moves.length, 0);
    assert.equal(A.chooseMove(result, {}), null);
    assert.equal(variations.result('garbage').error, true);
    assert.equal(A.chooseMove(null, {}), null);
});
test('late messages from replaced worker cannot corrupt new search', async () => {
    const { engine, workers } = fixture();
    const first = engine.analyze(FEN, 4);
    const old = workers[0];
    old.onerror();
    assert.equal((await first).error, true);
    const second = engine.analyze(FEN, 5);
    old.emit('uciok\nreadyok\nbestmove a2a3');
    old.onerror();
    ready(workers[1]);
    workers[1].emit('bestmove e2e4');
    assert.equal((await second).best, 'e2e4');
});
test('postMessage failure resolves request instead of leaving it pending', async () => {
    const { engine, workers } = fixture();
    const promise = engine.analyze(FEN, 5);
    workers[0].postMessage = () => { throw new Error('Worker closed'); };
    workers[0].emit('uciok');
    const result = await promise;
    assert.equal(result.error, true);
    assert.equal(result.reason, 'Worker closed');
});

test('rapid replacements send stop once and run only the last queued search', async () => {
    const { engine, workers } = fixture();
    const first = engine.analyze(FEN, 4), worker = workers[0];
    ready(worker);
    const second = engine.analyze(FEN, 5);
    const third = engine.analyze(FEN, 6);
    assert.equal((await first).cancelled, true);
    assert.equal((await second).cancelled, true);
    assert.equal(worker.sent.filter(line => line === 'stop').length, 1);
    worker.emit('info depth 4 score cp 900 pv a2a3\nbestmove a2a3');
    worker.emit('readyok');
    worker.emit('info depth 6 score cp 10 pv e2e4\nbestmove e2e4');
    const result = await third;
    assert.equal(result.best, 'e2e4');
    assert.equal(result.eval, 0.1);
    assert.deepEqual(worker.sent.filter(line => line.startsWith('go ')), ['go depth 4', 'go depth 6']);
});
