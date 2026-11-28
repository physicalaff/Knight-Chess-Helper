import './analysis-core.js';
import './uci-worker.js';

const localEngine = new KnightUciWorker(() => new Worker('stockfish/stockfish.js'));
let creatingOffscreen = null;
let currentAudio = null;
let activeMusicTabId = null;

const isChrome = typeof chrome.offscreen !== 'undefined';

async function setupOffscreen(force = false) {
    if (!isChrome) return;

    if (creatingOffscreen) {
        await creatingOffscreen;
        return;
    }

    if (!force && chrome.runtime.getContexts) {
        const contexts = await chrome.runtime.getContexts({
            contextTypes: ['OFFSCREEN_DOCUMENT']
        });
        if (contexts.length > 0) return;
    }

    if (force) {
        try {
            await chrome.offscreen.closeDocument();
        } catch (_) {}
    }

    creatingOffscreen = chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['WORKERS'],
        justification: 'Run Stockfish Web Worker locally'
    }).catch((err) => {
        if (!err.message.includes('Only a single offscreen')) {
            console.error('[ch:background] Failed to create offscreen document:', err);
        }
    }).finally(() => {
        creatingOffscreen = null;
    });

    await creatingOffscreen;
}

function timedFetch(url, ms = 9000) {
    const ctrl = new AbortController();
    const tid  = setTimeout(() => ctrl.abort(), ms);
    return fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(tid));
}

async function sendDailyPing() {
    try {
        let storage = await chrome.storage.local.get(['anonymousClientId', 'lastPingDate', 'appConfig']);
        
        if (storage.appConfig?.telemetryEnabled !== true) {
            return;
        }

        let clientId = storage.anonymousClientId;
        let lastPingDate = storage.lastPingDate;

        if (!clientId) {
            clientId = 'usr_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            await chrome.storage.local.set({ anonymousClientId: clientId });
        }

        const today = new Date().toDateString();

        if (lastPingDate === today) {
            return;
        }

        const serverUrl = 'https://script.google.com/macros/s/AKfycbwdu8LZ6sgs49xgYL3noWeRLFkFjBKf9kkQXgJzvbp2PCyU1n8CPe3OxI88pzzpmylu/exec';

        const response = await fetch(serverUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ id: clientId })
        });

        if (response.ok) {
            await chrome.storage.local.set({ lastPingDate: today });
        }
    } catch (err) {
    }
}

function handleVisibilityChange(visible) {
    if (currentAudio && currentAudio.src.includes('sf.mp3')) {
        if (visible) {
            currentAudio.play().catch(() => {});
        } else {
            currentAudio.pause();
        }
    }
}

function stopMusic() {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
    }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender && sender.id && sender.id !== chrome.runtime.id) return;
    if (message.target !== 'background') return;

    if (message.type === 'FETCH_BOOK') {
        const fen = message.fen;
        timedFetch(
            `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&topGames=0&recentGames=0`,
            4000
        )
        .then(res => {
            if (!res.ok) throw new Error();
            return res.json();
        })
        .then(data => {
            sendResponse({ opening: data.opening, moves: data.moves });
        })
        .catch(() => {
            sendResponse(null);
        });
        return true;
    }

    if (message.type === 'SET_VISIBILITY') {
        if (isChrome) {
            setupOffscreen().then(() => {
                chrome.runtime.sendMessage({
                    target: 'offscreen',
                    type: 'SET_VISIBILITY',
                    visible: message.visible
                });
            });
        } else {
            handleVisibilityChange(message.visible);
        }
        return;
    }

    if (message.type === 'STOP_SOUND') {
        if (isChrome) {
            setupOffscreen().then(() => {
                chrome.runtime.sendMessage({
                    target: 'offscreen',
                    type: 'STOP_SOUND'
                }).catch(() => {});
            });
        } else {
            stopMusic();
        }
        return;
    }

    if (message.type === 'PLAY_SOUND') {
        if (message.sound === 'sf.mp3') {
            activeMusicTabId = sender.tab?.id;
        }
        if (isChrome) {
            setupOffscreen().then(() => {
                chrome.runtime.sendMessage({
                    target: 'offscreen',
                    type: 'PLAY_SOUND',
                    sound: message.sound,
                    tabId: sender.tab?.id
                });
            });
        } else {
            try {
                if (currentAudio && !currentAudio.paused && !currentAudio.ended) {
                    return;
                }
                currentAudio = new Audio(chrome.runtime.getURL(`assets/${message.sound}`));
                currentAudio.volume = 0.55;
                currentAudio.play().catch(() => {});
            } catch (_) {}
        }
        return;
    }

    if (message.type === 'ANALYZE') {
        const tabId = sender.tab?.id;
        if (!tabId) return;
        // Results arrive on a separate message; close this request channel now.
        sendResponse({ accepted: true });

        if (isChrome) {
            setupOffscreen().then(() => {
                chrome.runtime.sendMessage({
                    target: 'offscreen',
                    type: 'ANALYZE',
                    fen: message.fen,
                    depth: message.depth,
                    requestId: message.requestId,
                    tabId: tabId
                }).catch((err) => {
                    console.warn('[ch:background] Failed to send message to offscreen document, recreating offscreen:', err);
                    setupOffscreen(true).then(() => {
                        chrome.runtime.sendMessage({
                            target: 'offscreen',
                            type: 'ANALYZE',
                            fen: message.fen,
                            depth: message.depth,
                            requestId: message.requestId,
                            tabId: tabId
                        }).catch(err2 => {
                            console.error('[ch:background] Message retry to offscreen failed:', err2);
                        });
                    });
                });
            });
        } else {
            const analysisPromise = localEngine.analyze(message.fen, message.depth);

            analysisPromise.then((result) => {
                chrome.tabs.sendMessage(tabId, {
                    type: 'ANALYSIS_RESULT',
                    requestId: message.requestId,
                    data: result
                });
            });
        }
        return;
    }

    if (message.type === 'ANALYSIS_RESULT') {
        chrome.tabs.sendMessage(message.tabId, {
            type: 'ANALYSIS_RESULT',
            requestId: message.requestId,
            data: message.data
        }).catch(() => {}); // tab may have been closed before the result arrived
    }
});

chrome.tabs.onRemoved.addListener((tabId) => {
    if (activeMusicTabId === tabId) {
        activeMusicTabId = null;
        if (isChrome) {
            chrome.runtime.sendMessage({
                target: 'offscreen',
                type: 'STOP_SOUND'
            }).catch(() => {});
        } else {
            stopMusic();
        }
    }
});

if (!isChrome) {
    setInterval(() => {
        try {
            chrome.runtime.getPlatformInfo(() => {});
        } catch (e) {}
    }, 20000);
}

sendDailyPing();
