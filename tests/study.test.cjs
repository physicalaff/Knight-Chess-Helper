const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../vendor/chess.js');
require('../analysis-core.js');
require('../study.js');
require('./legacy-study.cjs');
const S = KnightStudy;

test('PGN follows only the main line and supports comments, NAGs and castling', () => {
    const fens = S.fromPGN('1. e4 {space} e5 2. Nf3 $1 (2. Bc4) Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O');
    assert.equal(fens.length, 10);
    assert.equal(S.advance(...fens.slice(-2)).san, 'O-O');
    assert.deepEqual(S.contiguous(fens), fens);
    for (const bad of ['', '1. e5', '1. e4 e5 2. Qg8', '1'.repeat(100001)]) assert.throws(() => S.fromPGN(bad));
});

test('black to move in a FEN setup keeps its move number and supports underpromotion', () => {
    const fens = S.fromPGN('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/p7/4K3 b - - 0 42"]\n\n42... a1=N');
    const m = S.grade(...fens, { best:'a2a1q', eval:-9 }, {eval:0});
    assert.equal(m.number, '42…');
    assert.equal(m.san,'a1=N');
    assert.equal(m.bestSan,'a1=Q+');
    assert.equal(m.grade,'blunder');
    assert.notEqual(m.alternative, m.after);
});

test('a scrub or illegal move cannot join two runs, en passant is retained', () => {
    const f = S.fromPGN('1. e4 c5 2. e5 d5 3. exd6');
    assert.equal(S.advance(...f.slice(-2)).san, 'exd6');
    assert.deepEqual(S.contiguous([f[0], f[1], f[1], f[3], f[4], f[5]]), f.slice(3));
    const jump = f[1].replace('8/8/4P3','4P3/8/8');
    assert.equal(S.advance(f[0], jump), null);
});

test('best line, reply, terminal mate and side to move share a consistent perspective', () => {
    const f = S.fromPGN('1. f3 e5 2. g4 Qh4#');
    const forced = {best:'d8h4', mate:-1, eval:0};
    const m = S.grade(f[2],f[3], {best:'e2e4', eval:0, moves:[{move:'e2e4',pv:['e2e4','b8c6']}]}, forced);
    assert.equal(m.grade,'blunder');
    assert.deepEqual(m.line,['e4','Nc6']);
    assert.deepEqual(m.reply,['Qh4#']);
    const mate = S.grade(f[3],f[4],forced,{terminal:true, mate:-1, eval:0});
    assert.equal(mate.accuracy,100);
    assert.equal(mate.san,'Qh4#');
    assert.equal(S.format(mate.score),'−#');
    assert.equal(S.format({terminal:true,eval:0}),'½–½');
});

test('auto hints only run in a recognized practice or finished game context', () => {
    assert.equal(S.studyMode('/play/computer'), 'bot');
    assert.equal(S.studyMode('/ru/analysis/game/live/123'), 'study');
    assert.equal(S.studyMode('/game/live/123', true), 'study');
    for (const path of ['/game/live/123','/game/daily/999','/play/online','/play/computerxyz','/']) {
        assert.equal(S.studyMode(path),null);
    }
});

test('annotated PGN preserves move order, terminal result and readable comments on import', () => {
    const f = S.fromPGN('1.f3 e5 2.g4 Qh4# 0-1');
    const moves = f.slice(1).map((after,i) => {
        const move = S.advance(f[i],after);
        return { before:f[i], san:move.san, grade:'best', line:[move.san], score:{eval:0.13} };
    });
    const text = S.annotatedPGN(moves);
    assert.match(text,/\[Result "0-1"\]/);
    assert.match(text,/\[%eval 0.13\]/);
    assert.deepEqual(S.fromPGN(text),f);
    assert.deepEqual(S.fromPGN(S.annotatedPGN(moves.slice(1))),f.slice(1));
});
