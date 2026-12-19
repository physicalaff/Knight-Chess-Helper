/* Historical 1.3.x fixture only. These website adapters are not included in the release. */
(function (scope) {
    'use strict';
    const { Chess } = scope.KnightChess;
    function fromMoveList(doc) {
        // Read the main line only. Figurines may be icons without a text node.
        const nodes = doc.querySelectorAll('.main-line-ply, .move-list-row .node:not(.variation .node), [data-ply].move-text');
        if (!nodes.length || nodes.length > 1000) return [];
        const game = new Chess();
        const positions = [game.fen()];
        try {
            for (const node of nodes) {
                if (node.parentElement.closest('.main-line-ply, .move-list-row .node, .variation')) continue;
                const icon = node.querySelector('[data-figurine]')?.getAttribute('data-figurine') || '';
                const text = node.textContent.replace(/^\s*\d+\.+/, '').replace(/\s|[!?]/g, '')
                    .replace(/[♔-♟]/g, c => 'KQRBNP'[(c.charCodeAt(0) - 9812) % 6]);
                const san = /^[KQRBN]$/i.test(icon) && !/^[KQRBN]/.test(text) ? icon.toUpperCase() + text : text;
                game.move(san);
                positions.push(game.fen());
            }
        } catch { return []; }
        return positions;
    }

    function studyMode(path, finished) {
        if (/^\/(?:[a-z]{2}\/)?(?:analysis|games\/review|game\/analysis|practice)(?:\/|$)/.test(path)) return 'study';
        if (/^\/(?:[a-z]{2}\/)?(?:play\/computer|game\/computer|computer)(?:\/|$)/.test(path)) return 'bot';
        return finished ? 'study' : null;
    }

    Object.assign(scope.KnightStudy, { fromMoveList, studyMode });
})(globalThis);
