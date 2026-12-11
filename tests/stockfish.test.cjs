const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Worker } = require('node:worker_threads');
require('../analysis-core.js');
require('../uci-worker.js');

test('bundled Stockfish WASM returns ten real candidates', { timeout: 20000 }, async () => {
    let thread;
    const engine = new KnightUciWorker(() => {
        thread = new Worker(path.join(__dirname, 'stockfish-node-worker.cjs'));
        const adapter = {
            postMessage: line => thread.postMessage(line),
            terminate: () => thread.terminate()
        };
        thread.on('message', line => adapter.onmessage({ data: line }));
        thread.on('error', error => adapter.onerror(error));
        return adapter;
    });
    try {
        const result = await engine.analyze('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 4);
        assert.ok(!result.error, result.reason);
        assert.match(result.best, KnightAnalysis.MOVE);
        assert.equal(result.moves.length, 10);
        assert.equal(new Set(result.moves.map(m => m.move)).size, 10);

        const mate = await engine.analyze('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 4);
        assert.equal(mate.terminal, true);
        assert.ok(mate.mate > 0, 'white gave checkmate');

        const stalemate = await engine.analyze('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 4);
        assert.equal(stalemate.terminal, true);
        assert.equal(stalemate.mate, null);
    } finally { await thread?.terminate(); }
});
