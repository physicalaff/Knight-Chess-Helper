/* Exercise the full review controller with the real bundled WASM. A small
 * in-memory DOM fixture is not a substitute for tests/extension-smoke.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { Worker } = require('node:worker_threads');
require('../analysis-core.js');
require('../vendor/chess.js');
require('../study.js');
require('../uci-worker.js');
const root = path.resolve(__dirname, '..');

test('offline sample through review UI → real Stockfish → board, side filter, report and private export',
    { timeout: 30000 }, async () => {
    const nodes = new Map(), notes = [], engines = [], workers = [], engineURLs = [];
    let report = '', download = null;
    const element = () => {
        const flags = new Set(), attrs = new Map();
        return {
            id:'', value:'', innerHTML:'', textContent:'', isConnected:true, disabled:false, offsetHeight:35,
            children:[], focus(){}, querySelectorAll(){return [];},
            classList:{add:k=>flags.add(k), remove:k=>flags.delete(k), contains:k=>flags.has(k),
                toggle(k,on){if (on===undefined) on=!flags.has(k); on?flags.add(k):flags.delete(k);return on;}},
            setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
            replaceChildren(...children){this.children=children;}, click(){},
        };
    };
    const get = id => { if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id); };
    const ext = 'chrome-extension://knight-fixture/';
    function BrowserWorker(url) {
        engineURLs.push(url);
        assert.equal(url, ext+'stockfish/stockfish.js');
        const thread = new Worker(path.join(__dirname,'stockfish-node-worker.cjs'));
        workers.push(thread);
        const adapter = {postMessage:line=>thread.postMessage(line), terminate:()=>thread.terminate()};
        thread.on('message', data=>adapter.onmessage({data})); thread.on('error', error=>adapter.onerror(error));
        return adapter;
    }
    const ctx = vm.createContext({ KnightStudy, KnightAnalysis, KnightChess,
        KnightUciWorker: class extends KnightUciWorker {constructor(...a){super(...a);engines.push(this);}},
        KnightReviewPage:{allowed:()=>true}, appConfig:{lang:'en'}, $:get,
        el:(tag,props)=>Object.assign(element(),props),
        Worker:BrowserWorker, chrome:{runtime:{getURL:p=>ext+p}},
        t:key=>key, showNotification:msg=>notes.push(msg), console,
        navigator:{clipboard:{writeText:async text=>{report=text;}}},
        setTimeout:(f,n)=>{const t=setTimeout(f,n);t.unref();return t;},
        Blob, URL:{createObjectURL:blob=>{download=blob;return 'blob:fixture';},revokeObjectURL(){}},
    });
    try {
        const ui = vm.runInContext(fs.readFileSync(path.join(root,'review.js'),'utf8')+'\nKnightReview',ctx);
        ui.bind(); get('ch-depth').value='7';
        const start=get('ch-start-analysis-btn');
        get('ch-pgn').value='1. e4 e5 *'; await start.onclick();
        assert.match(get('ch-review-message').textContent,/finished game/);
        assert.equal(engines.length,0);
        get('ch-pgn-example').onclick();
        assert.equal(get('ch-pgn').value, '1. e4 e5 *','never replace a nonempty import');
        get('ch-pgn-clear').onclick();
        get('ch-pgn-example').onclick();
        assert.equal(engines.length,0,'example only fills the input');
        get('ch-pgn').value='[White "PrivateWhite"]\n[Black "PrivateBlack"]\n\n'+get('ch-pgn').value;
        await start.onclick();
        assert.deepEqual(engineURLs,[ext+'stockfish/stockfish.js']);
        assert.equal(engines[0].worker,null);
        assert.equal(start.disabled,false);
        assert.equal(get('ch-review-message').textContent,'PGN · Plies 7 · Depth 7');
        assert.equal(get('ch-review-progress').value,8);
        assert.match(get('ch-acc-white').textContent,/\d+%/);
        assert.match(get('ch-acc-black').textContent,/\d+%/);
        const moves=get('ch-analysis-moves-list');
        assert.equal(moves.children.length,7);
        moves.children[6].onclick();
        assert.equal((get('ch-diagram').innerHTML.match(/<rect /g)||[]).length,64);
        assert.match(get('ch-coach').innerHTML,/Checkmate/);
        const filter=get('ch-filter-side'); filter.value='b';filter.onchange();assert.equal(moves.children.length,3);
        filter.value='';filter.onchange();
        await get('ch-copy-report').onclick();
        assert.equal(report.split('\n').length,8);
        assert.match(report,/Qxf7#/);
        assert.doesNotMatch(report,/PrivateWhite|PrivateBlack/);
        get('ch-export-pgn').onclick();
        const exported=await download.text();
        assert.match(exported,/\[%eval /);
        assert.doesNotMatch(exported,/PrivateWhite|PrivateBlack/);
        assert.equal(KnightStudy.fromFinishedPGN(exported).length,8);
        assert.equal(notes.at(-1),'Report copied');
    } finally {for(const engine of engines) engine.close(); await Promise.all(workers.map(w=>w.terminate()));}
});

test('release vendors the matching Stockfish 19.0.2 binaries, corresponding source, and embedded network', ()=>{
    const source='stockfish/stockfish-19.0.2-corresponding-source.tar.gz';
    const sha = bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
    for (const [file,expected] of [
        ['stockfish/stockfish.js','2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c'],
        ['stockfish/stockfish.wasm','ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de'],
        [source,'09c5da0f1afc79f3ff44e01d8e4135e6fef83edce563f75957baa306871c67c8'],
    ]) assert.equal(sha(fs.readFileSync(path.join(root,file))),expected,file);
    const network=execFileSync('python3',['-c',
        'import sys,tarfile; t=tarfile.open(sys.argv[1]); assert all(t.getmember(i).isfile() for i in ("sf-src/build.js","sf-src/Copying.txt","sf-src/src/Makefile")); sys.stdout.buffer.write(t.extractfile("sf-src/src/nn-61e7af4bb97d.nnue").read())',path.join(root,source)],
        {maxBuffer:10_000_000});
    assert.equal(sha(network),'61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b');
});
