const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
require('../analysis-core.js');
require('../vendor/chess.js');
require('../study.js');
require('../uci-worker.js');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('manifest grants no surface on human, bot, finished, ambiguous or SPA game tabs', () => {
    const m = JSON.parse(read('manifest.json'));
    assert.equal(m.manifest_version,3);
    for (const key of ['content_scripts','web_accessible_resources','externally_connectable','permissions',
        'host_permissions','optional_host_permissions','optional_permissions','devtools_page','commands',
        'chrome_url_overrides','side_panel']) assert.equal(Object.hasOwn(m, key), false, key);
    assert.deepEqual(m.background, { service_worker: 'background.js' });
    assert.match(m.content_security_policy.extension_pages, /frame-ancestors 'none'/);
    assert.match(m.content_security_policy.extension_pages, /connect-src 'self'/);
    assert.doesNotMatch(m.content_security_policy.extension_pages, /https?:|unsafe-inline|'unsafe-eval'/);
});

test('toolbar always opens the same private page and never touches the host tab', () => {
    const opened = []; let click;
    const fake = { action:{ onClicked:{ addListener:f=>{ click=f; } } },
        tabs:{ create:details => { opened.push({...details}); return Promise.resolve(); } },
        runtime:{ getURL:p=>'chrome-extension://example/' + p } };
    vm.runInNewContext(read('background.js'), { chrome: fake });
    for (const page of ['/game/live/42','/analysis','/play/computer','/game/daily/11']) {
        const tab = { id: 12, url: 'https://www.chess.com'+page };
        click(new Proxy(tab,{get(){throw Error('toolbar inspected the game tab');}}));
    }
    assert.deepEqual(opened, Array.from({length:4},()=>({url:'chrome-extension://example/review.html'})));
});

test('finished PGN gate supports resignation, agreed draw and forced terminal; rejects unfinished or mismatched', () => {
    assert.equal(KnightStudy.fromFinishedPGN('1. e4 e5 1-0').length,3);
    assert.equal(KnightStudy.fromFinishedPGN('1. e4 e5 1/2-1/2').length,3);
    assert.equal(KnightStudy.fromFinishedPGN('1. f3 e5 2. g4 Qh4#').length,5);
    assert.equal(KnightStudy.fromFinishedPGN('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/p7/4K3 b - - 0 42"]\n\n42... a1=N').length,2);
    for (const bad of ['',null,'1. e4 e5','1. e4 e5 *','1. e4 {1-0}', '1. e4 (1. d4) *',
        '[Result "1-0"]\n\n1.e4 *','1. f3 e5 2. g4 Qh4# 1-0','1. e5 0-1',
        '1.e4 e5 1-0\n\n[Event "Other game"]\n\n1.d4 d5 1-0', KnightChess.DEFAULT_POSITION]) {
        assert.throws(()=>KnightStudy.fromFinishedPGN(bad), bad || '(empty)');
    }
});

test('closing a worker resolves in-flight and queued jobs without launching another search', async () => {
    const commands = [];
    let stop = 0;
    const w = {postMessage:line=>commands.push(line), terminate:()=>stop++};
    const engine = new KnightUciWorker(()=>w);
    const first = engine.analyze(KnightChess.DEFAULT_POSITION,7,3);
    const second = engine.analyze(KnightChess.DEFAULT_POSITION,7,3);
    engine.close();
    assert.equal((await first).cancelled, true);
    assert.equal((await second).cancelled, true);
    assert.equal(stop,1);
    // Detached worker still tries to send results after navigation/cancellation.
    w.onmessage({data:'uciok\nreadyok\nbestmove e2e4'});
    assert.deepEqual(commands,['uci']);
    assert.equal((await engine.analyze(KnightChess.DEFAULT_POSITION,7,3)).cancelled,true);
    assert.equal(engine.worker,null);
});

test('review does not start on nested frames, ordinary sites, query/hash URLs or live board lookalikes', () => {
    function fixture(href, nested=false) {
        const nodes = new Map(), events = new Map(); let bound=0, rendered=0;
        const el = id => {
            if (!nodes.has(id)) nodes.set(id, { hidden:true, value:'', replaceChildren() {}, dispatchEvent() {},
                set innerHTML(_) { rendered++; } });
            return nodes.get(id);
        };
        const top = { addEventListener:(type,fn)=>events.set(type,fn) };
        top.top = nested ? {} : top;
        const context = vm.createContext({window:top, location:{href},
            navigator:{language:'en'}, localStorage:{getItem:()=>null,setItem(){}},
            document:{getElementById:el,documentElement:{}},chrome:{runtime:{getURL:p=>'chrome-extension://example/'+p}},
            KnightReview:{html:()=>'<section></section>',bind:()=>bound++,invalidate(){}}
        });
        vm.runInContext(read('review-page.js'), context);
        return {bound:()=>bound, rendered:()=>rendered,events,ctx:context};
    }
    const good = 'chrome-extension://example/review.html';
    const ok = fixture(good); assert.equal(ok.bound(),1); assert.equal(ok.rendered(),1);
    for (const bad of ['https://www.chess.com/game/live/1','https://www.chess.com/play/computer',
        'https://www.chess.com/analysis','chrome-extension://other/review.html',good+'?fen=x',good+'#board']) {
        assert.equal(fixture(bad).bound(),0);
    }
    assert.equal(fixture(good,true).bound(),0);
    ok.events.get('pagehide')();
    assert.equal(vm.runInContext('KnightReviewPage.allowed()',ok.ctx),false);
    ok.ctx.location.href = 'https://www.chess.com/play/online';
    ok.events.get('pageshow')({persisted:true});
    assert.equal(ok.bound(),1);
});

test('review updates only the current job in the same allowed document after delayed callbacks', async () => {
    const nodes = new Map(); const get = id => {
        if (!nodes.has(id)) nodes.set(id,{value:'',textContent:'',disabled:false,focus(){},isConnected:true,
            setAttribute(){},classList:{add(){},remove(){},toggle(){}}});
        return nodes.get(id);
    };
    let allowed=true, resolveSearch, closes=0, writes=0;
    const P=KnightStudy.fromFinishedPGN('1.e4 e5 1-0');
    class LateEngine {
        analyze(){return new Promise(r=>resolveSearch=r);}
        close(){closes++;}
    }
    const context=vm.createContext({ KnightStudy:{fromFinishedPGN:()=>P,grade:()=>{writes++;throw Error('stale grade');}},
        appConfig:{lang:'en'}, KnightReviewPage:{allowed:()=>allowed}, $:get, KnightUciWorker:LateEngine, console });
    const ui=vm.runInContext(read('review.js')+'\nKnightReview',context);
    ui.bind(); get('ch-pgn').value='1.e4 e5 1-0'; get('ch-depth').value='7';
    const waiting=get('ch-start-analysis-btn').onclick();
    assert.equal(typeof resolveSearch,'function');
    allowed=false; ui.invalidate();
    const before=get('ch-review-progress').value;
    resolveSearch({best:'e2e4',eval:0.1});
    await waiting;
    assert.equal(get('ch-review-progress').value,before);
    assert.equal(writes,0); assert.ok(closes>=1);
});

test('store artifact has a root manifest, all dependencies/licences, and no legacy gameplay runtime', () => {
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'knight-package-'));
    try {
        execFileSync('python3',['tests/build-package.py','--out',dir],{cwd:root});
        const zip=fs.readdirSync(dir).find(s=>s.endsWith('.zip'));
        const listed=execFileSync('python3',['-c','import sys,zipfile;print("\\n".join(zipfile.ZipFile(sys.argv[1]).namelist()))',path.join(dir,zip)],{encoding:'utf8'}).trim().split('\n');
        assert.equal(listed.includes('manifest.json'),true);
        const html=read('review.html'), manifest=JSON.parse(read('manifest.json'));
        for (const name of [manifest.background.service_worker,...Object.values(manifest.icons),
            ...Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1]),
            'stockfish/stockfish.js','stockfish/stockfish.wasm','stockfish/Copying.txt','stockfish/stockfish-19.0.2-corresponding-source.tar.gz',
            'vendor/chess.LICENSE.txt','THIRD-PARTY-NOTICES.md','PRIVACY.md','LICENSE']) {
            assert.ok(listed.includes(name),'missing '+name);
        }
        assert.equal(listed.some(n=>/^(?:offscreen|ui\.js|engine\.js|mouse\.js|hints\.js|book\.js|stats\.js|native-|tests\/|\.git)/.test(n)),false);
        for (const n of listed.filter(n=>n.endsWith('.js') && !n.startsWith('stockfish/') && !n.startsWith('vendor/'))) {
            assert.doesNotMatch(read(n), /chrome\.(?:scripting|webNavigation|debugger)|chrome\.runtime\.onMessage|chrome\.tabs\.(?:query|sendMessage)|connectNative|MutationObserver|sendDailyPing|fromMoveList|data-figurine|studyMode/, n);
        }
    } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
