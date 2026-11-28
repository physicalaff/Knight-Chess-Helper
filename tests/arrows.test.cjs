const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../analysis-core.js');

function fixture(flipped = false) {
    const overlays = [], listeners = new Map(), intervals = new Set(), timeouts = new Set();
    let fen = 'position-one';
    const board = { isConnected: true, flipped, classList: { contains: () => board.flipped },
        rect: { left: 20, top: 40, width: 640, height: 640 }, getBoundingClientRect: () => board.rect };
    const element = () => ({ style: {}, attrs: {}, children: [], classList: { add() {} },
        setAttribute(k, v) { this.attrs[k] = v; }, append(...children) { this.children.push(...children); },
        remove() { this.removed = true; } });
    const context = vm.createContext({
        KnightAnalysis, document: { querySelector: () => board, createElementNS: element,
            body: { append: e => overlays.push(e) } },
        window: { chessHelperEngine: { getFEN: () => fen },
            addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) },
        ResizeObserver: class { observe() {} disconnect() {} },
        setInterval: fn => { intervals.add(fn); return fn; }, clearInterval: fn => intervals.delete(fn),
        setTimeout: fn => { timeouts.add(fn); return fn; }, clearTimeout: fn => timeouts.delete(fn)
    });
    const source = fs.readFileSync(require.resolve('../ui.js'), 'utf8');
    vm.runInContext(source.slice(source.indexOf('let moveArrowCleanup = null;'), source.indexOf('function fontFaceCSS()')), context);
    return { context, board, overlays, intervals, timeouts, listeners, changeFen: () => { fen = 'position-two'; } };
}
test('three ranked arrows use real arrowheads, colors and labels', () => {
    const f = fixture();
    f.context.drawMoveArrows(['e2e4', 'd2d4', 'g1f3'], 'position-one');
    const svg = f.overlays[0];
    assert.equal(svg.children.length, 9);
    assert.equal(svg.children[7].attrs.fill, '#22c55e');
    assert.equal(svg.children[8].textContent, '1');
    assert.equal(svg.children[2].textContent, '3');
    assert.equal(svg.style.left, '20px');
    assert.equal(svg.style.width, '640px');
});
test('flipped board maps e2 to its inverted square center', () => {
    const f = fixture(true);
    f.context.drawMoveArrows(['e2e4'], 'position-one');
    assert.match(f.overlays[0].children[0].attrs.d, /^M 43.75 18.75 /);
});
test('arrows follow scroll and fully clean up after position change', () => {
    const f = fixture();
    f.context.drawMoveArrows(['e2e4'], 'position-one');
    f.board.rect.left = 100;
    f.listeners.get('scroll')();
    assert.equal(f.overlays[0].style.left, '100px');
    f.changeFen();
    [...f.intervals][0]();
    assert.equal(f.overlays[0].removed, true);
    assert.equal(f.intervals.size, 0);
    assert.equal(f.timeouts.size, 0);
    assert.equal(f.listeners.has('scroll'), false);
});
test('redrawing replaces previous arrows and ignores malformed moves', () => {
    const f = fixture();
    f.context.drawMoveArrows(['e2e4'], 'position-one');
    f.context.drawMoveArrows(['invalid', 'd2d4', 'd2d4'], 'position-one');
    assert.equal(f.overlays[0].removed, true);
    assert.equal(f.overlays[1].children.length, 3);
    assert.equal(f.intervals.size, 1);
});
