const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../vendor/chess.js');
require('../analysis-core.js');
require('../study.js');
require('./legacy-study.cjs');

function fixture() {
    const [start, e4] = KnightStudy.fromPGN('1.e4');
    let fen = start, side = 'w', busy = false;
    const board = {}, requests = [], overlays = [], storage = {};
    const nodes = { 'ch-auto-hints': {}, 'ch-auto-status': {} };
    const engine = {
        getFEN: () => fen, myColor: () => side,
        analyze: (fen,depth,tries,lines,elo) => new Promise(resolve => requests.push({ fen, depth, lines, elo, resolve }))
    };
    const ctx = vm.createContext({
        KnightAnalysis, KnightStudy, KnightReview: {busy: () => busy},
        appConfig: { lang: 'en', autoHints: true, boardTopThree: true, rageMode: true, bulletMode: true },
        window: { chessHelperEngine: engine, chessHelper: { autoPlay:false } },
        document: {querySelector: () => board}, location: { pathname: '/analysis' },
        chrome: {storage:{local:{set: values => Object.assign(storage,structuredClone(values))}}},
        $: id => nodes[id], bubble: {classList:{toggle(){}}}, syncStats() {},
        clearMoveArrows: () => { overlays.length = 0; },
        drawMoveArrows: (...args) => overlays.push(args)
    });
    const hints = vm.runInContext(fs.readFileSync(require.resolve('../hints.js'),'utf8') + '\nKnightHints',ctx);
    return { hints, ctx, requests, overlays, start, e4, storage, toggle:nodes['ch-auto-hints'],
        change: () => { fen=e4; }, flip: () => {side='b';}, review: () => {busy=true;} };
}

test('stable position triggers a single persistent analysis without playing in Bullet mode', async () => {
    const f = fixture();
    await f.hints.tick();
    const search = f.hints.tick();
    await f.hints.tick();
    assert.equal(f.requests.length,1);
    assert.equal(f.requests[0].lines,3);
    f.requests[0].resolve({ best:'e2e4', moves:[{move:'d2d4'}], eval:0.22 });
    await search;
    assert.equal(f.overlays[0][1],f.start);
    assert.equal(f.overlays[0][2],true);
    assert.equal(f.hints.score(f.start).eval,0.22);
    await f.hints.tick();
    assert.equal(f.requests.length,1);
    f.review();
    await f.hints.tick();
    assert.equal(f.overlays.length,0);
});

test('obsolete results cannot replace a newer position, and disabling is persisted', async () => {
    const f = fixture();
    f.hints.bind();
    const first = f.hints.tick();
    f.change();
    await f.hints.tick();
    const second = f.hints.tick();
    f.requests[1].resolve({best:'c7c5'});
    await second;
    f.requests[0].resolve({best:'e2e4'});
    await first;
    assert.equal(f.overlays.length,1);
    assert.equal(f.overlays[0][1],f.e4);
    f.toggle.checked=false;
    f.toggle.onchange();
    assert.equal(f.overlays.length,0);
    assert.equal(f.storage.appConfig.autoHints,false);
});

test('bot mode waits for the player, and pending hints are discarded on navigation', async () => {
    const f = fixture();
    f.ctx.location.pathname='/play/computer';
    f.change();
    await f.hints.tick();
    await f.hints.tick();
    assert.equal(f.requests.length,0);
    f.flip();
    await f.hints.tick();
    const pending = f.hints.tick();
    f.ctx.location.pathname='/play/online';
    f.requests[0].resolve({best:'e7e5'});
    await pending;
    assert.equal(f.overlays.length,0);
});

test('automatic hints follow slider changes and only remove the limit when opted in', async () => {
    const f = fixture();
    for (const [level, full] of [[1320,false],[2740,false],[2740,true]]) {
        f.ctx.appConfig.elo = level;
        f.ctx.appConfig.fullHints = full;
        await f.hints.tick();
        const search = f.hints.tick();
        const request = f.requests.at(-1);
        assert.equal(request.elo, full ? null : level);
        request.resolve({best:'e2e4',moves:[{move:'d2d4'}],targetElo:request.elo});
        await search;
        assert.equal(f.overlays[0][0][0],'e2e4');
    }
    assert.equal(f.requests.length,3);
});
