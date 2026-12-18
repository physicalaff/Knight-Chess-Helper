const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../analysis-core.js');
require('../uci-worker.js');
const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('legacy Elo migrates into the selected mode and both limits stay within the UCI bounds', () => {
    const A = KnightAnalysis;
    assert.deepEqual(A.levels({elo:1100}), {regularElo:1320, rageElo:2300, elo:1320});
    assert.deepEqual(A.levels({elo:2500,rageMode:true}), {regularElo:1500,rageElo:2500,elo:2500});
    const config = {regularElo:1690, rageElo:3120, elo:1700};
    assert.equal(A.levels(config).elo,1690);
    assert.equal(A.levels({...config,rageMode:true}).elo,3120);
    assert.equal(A.elo(4500),3190);
    assert.equal(A.elo(NaN),1500);
});

test('native strength is applied to the right search, then explicitly released before review',async () => {
    const sent = [];
    const worker = { postMessage: s => sent.push(s), terminate() {} };
    const engine = new KnightUciWorker(()=>worker);
    const emit = data=>worker.onmessage({data});
    const low = engine.analyze(fen,10,3,1320);
    emit('uciok');
    assert.deepEqual(sent.slice(-4),['setoption name UCI_LimitStrength value true',
        'setoption name UCI_Elo value 1320','setoption name MultiPV value 3','isready']);
    emit('readyok');
    assert.equal(sent.at(-1),'go movetime 900');
    const high = engine.analyze(fen,10,3,2800);
    assert.ok((await low).cancelled);
    emit('bestmove e2e4');
    assert.equal(sent.at(-3),'setoption name UCI_Elo value 2800');
    emit('readyok');
    emit('info depth 11 multipv 1 score cp 35 pv e2e4\ninfo depth 11 multipv 2 score cp 24 pv d2d4\nbestmove d2d4');
    const result = await high;
    assert.equal(result.targetElo,2800);
    assert.equal(result.best,'d2d4');
    assert.equal(result.eval,0.24);
    const review = engine.analyze(fen,12,3);
    assert.equal(sent.at(-3),'setoption name UCI_LimitStrength value false');
    emit('readyok');
    assert.equal(sent.at(-1),'go depth 12');
    emit('info depth 12 score cp 31 pv e2e4\nbestmove e2e4');
    assert.equal((await review).targetElo,undefined);
});

test('limited searches never reuse an unrestricted evaluation or poison the review cache',async () => {
    const source=fs.readFileSync(require.resolve('../engine.js'),'utf8');
    const requests=[];
    const context=vm.createContext({
        analysisGeneration:0,engineCache:new Map(),chrome:{storage:{local:{get:async()=>({}),set:async()=>{}}}},
        analyzeOnce:async(f,d,l,e)=>{
            requests.push(e);
            return {result:{best:e===1320?'h2h3':'d2d4',moves:[]},searchTime:0};
        }
    });
    vm.runInContext(source.slice(source.indexOf('    async function analyze(fen,'),source.indexOf('    function clearCache()')),context);
    for(const level of [null,1320,1320,2800,null]){
        const r=await context.analyze(fen,10,2,3,level);
        assert.equal(r.best,level===1320?'h2h3':'d2d4');
    }
    assert.deepEqual(requests,[null,1320,1320,2800]);
});

test('both bot modes use the native choice and never replace it with a random or book move', async () => {
    const source=fs.readFileSync(require.resolve('../engine.js'),'utf8');
    const played=[], levels=[];
    const context=vm.createContext({
        running:false,runGeneration:0, state:{},lastFen:'',watchdog:0,
        cfg:{elo:1320,autoplayMinSeconds:0,autoplayMaxSeconds:0,randomTopMoves:true},
        getFEN:()=>fen,myColor:()=>'w',sleep:async()=>{},KnightAnalysis,
        KnightStudy:{studyMode:path=>path==='/play/computer'?'bot':null},
        CustomEvent:class {},window:{location:{pathname:'/play/computer'},chessHelper:{autoPlay:true},dispatchEvent(){}},
        analyze:async(f,d,t,n,elo)=>{
            levels.push(elo);
            return {best:'d2d4',moves:[{move:'e2e4'}],eval:0.1};
        },
        playMove:async move=>played.push(move)
    });
    vm.runInContext(source.slice(source.indexOf('    function botBoard()'),source.indexOf('    const resultModalSelector')),context);
    await context.tick();
    context.lastFen='';
    context.cfg.bulletMode=true;
    context.cfg.elo=2890;
    await context.tick();
    context.lastFen='';
    context.window.location.pathname='/play/online';
    await context.tick();
    assert.deepEqual(played,['d2d4','d2d4']);
    assert.deepEqual(levels,[1320,2890]);
});
