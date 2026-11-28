const { parentPort } = require('node:worker_threads');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
global.postMessage = line => parentPort.postMessage(line);
global.close = () => process.exit(0);
global.require = require;
global.__dirname = path.resolve(__dirname, '../stockfish');
// Old Emscripten expects filesystem loading, not Node's modern fetch API.
global.fetch = undefined;
const source = fs.readFileSync(path.join(global.__dirname, 'stockfish.js'), 'utf8')
    .replace('return file}', `return ${JSON.stringify(global.__dirname + path.sep)}+file}`);
vm.runInThisContext(source);
parentPort.on('message', line => global.onmessage({ data: line }));
