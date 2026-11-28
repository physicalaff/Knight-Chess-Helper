const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../analysis-core.js');
const source = fs.readFileSync(require.resolve('../ui.js'), 'utf8');

test('a delayed hint cannot play a move after the position changes', async () => {
    let resolveHint, fen = 'old-position', played = 0;
    const nodes = new Map();
    const getNode = id => {
        if (!nodes.has(id)) nodes.set(id, { textContent: '', title: '', disabled: false });
        return nodes.get(id);
    };
    const context = vm.createContext({
        $: getNode, appConfig: { rageMode: true, bulletMode: true },
        window: { chessHelperEngine: { getFEN: () => fen, hint: () => new Promise(r => { resolveHint = r; }), playInstant: () => played++ } },
        t: key => key, console, setTimeout: () => {}, clearTimeout: () => {}, hintTimeout: null
    });
    const start = source.indexOf("    $('ch-hint-btn').onclick = async () => {");
    const end = source.indexOf("    $('ch-reset-btn').onclick", start);
    vm.runInContext(source.slice(start, end), context);
    const pending = getNode('ch-hint-btn').onclick();
    fen = 'new-position';
    resolveHint({ best: 'e2e4', error: false });
    await pending;
    assert.equal(played, 0);
    assert.equal(getNode('ch-hint-btn').disabled, false);
    assert.equal(getNode('ch-hint-text').textContent, 'hint');
});

test('turning autoplay off invalidates an outstanding delayed move', () => {
    let generation = 4;
    const engineSource = fs.readFileSync(require.resolve('../engine.js'), 'utf8');
    const start = engineSource.indexOf('        cancelPendingMove() {');
    const end = engineSource.indexOf('\n        analyze,', start);
    const context = vm.createContext({ window: { dispatchEvent() {} }, CustomEvent: class {},
        runGeneration: generation, running: true, lastFen: 'position', prefetch: {}, state: { thinking: true } });
    vm.runInContext(`var engine = { ${engineSource.slice(start, end)} }; engine.cancelPendingMove();`, context);
    assert.equal(context.runGeneration, generation + 1);
    assert.equal(context.running, false);
    assert.equal(context.state.thinking, false);
    assert.equal(context.lastFen, '');
});
