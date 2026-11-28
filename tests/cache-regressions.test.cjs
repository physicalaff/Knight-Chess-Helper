const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../engine.js'), 'utf8');

function fixture() {
    let finish, requests = 0;
    const context = vm.createContext({
        cfg: {}, analysisGeneration: 0, engineCache: new Map(),
        analyzeOnce: () => { requests++; return new Promise(resolve => { finish = resolve; }); },
        chrome: { storage: { local: { get: async () => ({}), set: async () => {} } } }
    });
    vm.runInContext(source.slice(source.indexOf('    async function analyze(fen,'), source.indexOf('    function clearCache()')), context);
    return { context, finish: result => finish({ result, searchTime: 10 }), requests: () => requests };
}

test('reset invalidation prevents old analysis from repopulating the cache', async () => {
    const f = fixture();
    const pending = f.context.analyze('position', 6);
    f.context.analysisGeneration++;
    f.finish({ best: 'e2e4' });
    assert.equal((await pending).cancelled, true);
    assert.equal(f.context.engineCache.size, 0);
});

test('superseded analysis is not retried over the newer request', async () => {
    const f = fixture();
    const pending = f.context.analyze('position', 6);
    f.finish({ error: true, cancelled: true, best: null });
    assert.equal((await pending).cancelled, true);
    assert.equal(f.requests(), 1);
});
