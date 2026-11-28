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
    } finally { await thread?.terminate(); }
});
