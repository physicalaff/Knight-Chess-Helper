# Software included in this package

Knight's application code: copyright 2026 physical, MIT; see LICENSE. The included engine and chess rules library have separate licences.

## Stockfish.js 19 Lite • single thread

Copyright the Stockfish and Stockfish.js contributors, including contributors credited in the header of stockfish/stockfish.js. GPLv3; see stockfish/Copying.txt.

The exact JS and WebAssembly binaries are unmodified copies (renamed together) of bin/stockfish-19-lite-single.js and bin/stockfish-19-lite-single.wasm from [stockfish 19.0.2 on npm](https://registry.npmjs.org/stockfish/-/stockfish-19.0.2.tgz). The npm integrity value is:

    sha512-07S8KS41u7LbhlI3cgdl//zeJtBk9/ul3Q2FId9gWXNRXCoNn3D+iURp8DxYDEZtXhrx8lk6MeZR/jg46/eKIA==

SHA-256 of exact files in that package and this extension:

    2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c  stockfish/stockfish.js
    ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de  stockfish/stockfish.wasm

[Corresponding source tree and build instructions](https://github.com/nmrugg/stockfish.js/tree/6ab3d63f7fe06d609b113f1caff2eac039542843) (v19.0.2) · [Download source archive](https://github.com/nmrugg/stockfish.js/archive/6ab3d63f7fe06d609b113f1caff2eac039542843.tar.gz) · [Stockfish 19 Lite network named by upstream](https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d).

A local redistributable [source archive](stockfish/stockfish-19.0.2-corresponding-source.tar.gz) is included in this package, with the build scripts, GPL licence, source tree at the commit above, and the [exact neural network used by the Lite build](https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue). It is inert, not loaded by the extension. SHA-256:

    09c5da0f1afc79f3ff44e01d8e4135e6fef83edce563f75957baa306871c67c8  stockfish-19.0.2-corresponding-source.tar.gz
    61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b  src/nn-61e7af4bb97d.nnue

Upstream documents Emscripten 6.0.9 and `npm run build-single-lite`. The binaries matched by checksum are from the upstream package, not a local rebuild.

## chess.js 1.4.0

Copyright 2025 Jeff Hlywa and contributors. The CommonJS build is wrapped to provide a local browser namespace in vendor/chess.js. BSD-2-Clause; see vendor/chess.LICENSE.txt. [Source, v1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0).
