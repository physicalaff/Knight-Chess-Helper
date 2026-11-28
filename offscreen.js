const engine = new KnightUciWorker(() => new Worker(chrome.runtime.getURL('stockfish/stockfish.js')));
let currentAudio = null;

chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender?.id !== chrome.runtime.id || message?.target !== 'offscreen') return;
    if (message.type === 'ANALYZE') {
        engine.analyze(message.fen, message.depth).then(data => chrome.runtime.sendMessage({
            target: 'background', type: 'ANALYSIS_RESULT', requestId: message.requestId,
            tabId: message.tabId, data
        }).catch(() => {}));
    } else if (message.type === 'STOP_SOUND') {
        currentAudio?.pause();
        currentAudio = null;
    } else if (message.type === 'SET_VISIBILITY' && currentAudio?.src.includes('sf.mp3')) {
        if (message.visible) currentAudio.play().catch(() => {});
        else currentAudio.pause();
    } else if (message.type === 'PLAY_SOUND' && /^[\w-]+\.mp3$/.test(message.sound)) {
        if (currentAudio && !currentAudio.paused && !currentAudio.ended) return;
        currentAudio = new Audio(chrome.runtime.getURL(`assets/${message.sound}`));
        currentAudio.volume = 0.55;
        currentAudio.play().catch(() => {});
    }
});
