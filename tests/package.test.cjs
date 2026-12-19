const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../analysis-core.js');
const root = path.resolve(__dirname, '..');

test('Stockfish-only package needs no external host or engine selector', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json')));
    assert.equal((manifest.permissions || []).includes('nativeMessaging'), false);
    assert.equal('engineId' in KnightAnalysis.settings(), false);
    for (const file of ['background.js', 'engine.js', 'ui.js']) {
        const code = fs.readFileSync(path.join(root, file), 'utf8');
        assert.doesNotMatch(code, /connectNative|nativeRequest|ch-engine-select|native-engines/);
    }
    for (const file of [manifest.background.service_worker,
        ...(manifest.content_scripts || []).flatMap(script => [...script.js, ...(script.css || [])]),
        'stockfish/stockfish.js', 'stockfish/stockfish.wasm']) {
        assert.equal(fs.existsSync(path.join(root, file)), true, file);
    }
});

test('runtime contains no removed audio or character-theme paths', () => {
    for (const file of ['ui.js', 'background.js', 'offscreen.js']) {
        const code = fs.readFileSync(path.join(root, file), 'utf8');
        assert.doesNotMatch(code, /PLAY_SOUND|STOP_SOUND|SET_VISIBILITY|new Audio\b|sfMode|sf-theme|muteVictorySound|muteGreetingSound|muteSfMusic|sf\.(gif|mp3)/);
    }
    const assets = fs.readdirSync(path.join(root, 'assets'));
    assert.equal(assets.some(file => /\.(mp3|gif)$/i.test(file)), false);
});
