const { parentPort } = require('node:worker_threads');
const engine = require('../stockfish/stockfish.js')();
engine.listener = line => parentPort.postMessage(line);
parentPort.on('message', line => engine.processCommand(line));
