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

test('stored configuration and backups cannot resurrect removed keys', () => {
    const context = vm.createContext({
        appConfig: { lang: 'ru', elo: 1300, hintHotkey: '', ...KnightAnalysis.settings() },
        KnightAnalysis
    });
    const start = source.indexOf('function mergeKnownSettings(input)');
    const end = source.indexOf('\nasync function init()', start);
    vm.runInContext(source.slice(start, end), context);
    context.input = { lang: 'en', elo: 1400, hintHotkey: 'Ctrl+KeyH', sfMode: true, muteVictorySound: false,
        muteGreetingSound: false, muteSfMusic: false, autoplayMinSeconds: 2, autoplayMaxSeconds: 4 };
    const merged = vm.runInContext('mergeKnownSettings(input)', context);
    assert.equal(merged.lang, 'en');
    assert.equal(merged.elo, 1400);
    assert.equal(merged.hintHotkey, 'Ctrl+KeyH');
    assert.equal(merged.autoplayMinSeconds, 2);
    for (const key of ['sfMode', 'muteVictorySound', 'muteGreetingSound', 'muteSfMusic']) {
        assert.equal(Object.hasOwn(merged, key), false);
    }
    assert.equal(vm.runInContext('mergeKnownSettings(null).lang', context), 'ru');
});

test('hint hotkey normalization keeps modifiers and ignores modifier-only presses', () => {
    const start = source.indexOf('let hintHotkeyCapture = false;');
    const end = source.indexOf('\nfunction mergeKnownSettings', start);
    const context = vm.createContext({ t: key => key });
    vm.runInContext(source.slice(start, end), context);

    assert.equal(vm.runInContext("hotkeyFromEvent({ key: 'h', code: 'KeyH', ctrlKey: true, shiftKey: true })", context), 'Ctrl+Shift+KeyH');
    assert.equal(vm.runInContext("formatHotkey('Ctrl+Shift+KeyH')", context), 'Ctrl + Shift + H');
    assert.equal(vm.runInContext("hotkeyFromEvent({ key: 'Control', code: 'ControlLeft', ctrlKey: true })", context), '');
});

test('review example loads a complete game without replacing an entered PGN', () => {
    require('../vendor/chess.js');
    require('../study.js');
    const review = fs.readFileSync(require.resolve('../review.js'), 'utf8');
    const nodes = new Map();
    const getNode = id => {
        if (!nodes.has(id)) nodes.set(id, { value: '', focus() { this.focused = true; } });
        return nodes.get(id);
    };
    const context = vm.createContext({ $: getNode, KnightStudy, KnightAnalysis, appConfig: { lang: 'en' }, t: key => key });
    vm.runInContext(review + '\nKnightReview.bind();', context);
    const example = getNode('ch-pgn-example');
    const pgn = getNode('ch-pgn');
    assert.equal(example.disabled, false);
    pgn.value = '1. d4 d5 *';
    pgn.oninput();
    assert.equal(example.disabled, true);
    example.onclick();
    assert.equal(pgn.value, '1. d4 d5 *');
    pgn.value = '';
    pgn.oninput();
    example.onclick();
    const positions = KnightStudy.fromPGN(pgn.value);
    const game = new KnightChess.Chess();
    game.loadPgn(pgn.value);
    assert.equal(positions.length, 8);
    assert.ok(game.isCheckmate());
    assert.equal(game.getHeaders().Result, '1-0');
    assert.equal(getNode('ch-pgn-toggle').textContent, '✓ PGN');
    assert.equal(example.disabled, true);
    assert.equal(getNode('ch-start-analysis-btn').focused, true);
});
