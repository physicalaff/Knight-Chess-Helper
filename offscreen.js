const engine = new KnightUciWorker(() => new Worker(chrome.runtime.getURL('stockfish/stockfish.js')));

chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender?.id !== chrome.runtime.id || message?.target !== 'offscreen') return;
    if (message.type === 'ANALYZE') {
        engine.analyze(message.fen, message.depth, message.lines, message.elo).then(data => chrome.runtime.sendMessage({
            target: 'background', type: 'ANALYSIS_RESULT', requestId: message.requestId,
            tabId: message.tabId, data
        }).catch(() => {}));
    }
});
