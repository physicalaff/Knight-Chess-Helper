(() => {
    const STORAGE_KEY = 'knightGameStats';
    const RESULTS = new Set(['WIN', 'LOSS', 'DRAW']);
    let pending = Promise.resolve();

    function matchResult(title, color, player = '', opponent = '') {
        if (color !== 'w' && color !== 'b') return null;
        const clean = text => String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
        const text = clean(title);
        if (/^(?:(?:1\/2|½)\s*[-–−]\s*(?:1\/2|½)|draw(?:n)?(?: by .+)?|stalemate|ничья(?: (?:по|из-за|вследствие) .+)?|пат)[!.]*$/u.test(text)) return 'DRAW';
        const score = text.match(/^([01])\s*[-–−]\s*([01])$/u);
        if (score && score[1] !== score[2]) return (score[1] === '1') === (color === 'w') ? 'WIN' : 'LOSS';
        const named = text.match(/^(.+?)\s+(wins?|won|lost|loses|resigned|выиграл[аи]?|победил[аи]?|проиграл[аи]?|сдал(?:ся|ась|ись))(?=\s|[!.:]|$)/u);
        if (!named) return null;
        const subject = named[1];
        let isPlayer;
        if (subject === 'white' || subject === 'белые') isPlayer = color === 'w';
        else if (subject === 'black' || subject === 'чёрные' || subject === 'черные') isPlayer = color === 'b';
        else if (subject === 'you' || subject === 'вы' || (player && subject === clean(player))) isPlayer = true;
        else if (subject === 'opponent' || subject === 'your opponent' || subject === 'соперник' || (opponent && subject === clean(opponent))) isPlayer = false;
        else return null;
        const subjectWon = /^(?:wins?|won|выиграл|победил)/u.test(named[2]);
        return isPlayer === subjectWon ? 'WIN' : 'LOSS';
    }

    function parseRating(text) {
        const match = String(text ?? '').trim().match(/^(?:\(([1-9]\d{1,3})\)|([1-9]\d{1,3}))\??$/);
        const value = Number(match?.[1] ?? match?.[2]);
        return value >= 100 && value <= 4000 ? value : null;
    }

    function parseRatingChange(text) {
        const match = String(text ?? '').trim().match(/^([+−-])\s*(\d{1,3})$/u);
        return match ? Number(match[2]) * (match[1] === '+' ? 1 : -1) : null;
    }

    async function getStats() {
        const stored = (await chrome.storage.local.get([STORAGE_KEY]))[STORAGE_KEY];
        if (!stored) return { wins: 0, games: 0, history: [], seen: [] };
        return stored;
    }

    function addGame({ gameId, color, result, playerRating, eloChange }) {
        if (!gameId || !RESULTS.has(result) || (color !== 'w' && color !== 'b')) return Promise.resolve(null);
        const write = async () => {
            const stats = await getStats();
            if (stats.seen.includes(gameId)) return null;
            stats.seen = [gameId, ...stats.seen].slice(0, 512);
            stats.history = [{ gameId, color, result, playerRating, eloChange, playedAt: Date.now() }, ...stats.history].slice(0, 8);
            stats.games++;
            if (result === 'WIN') stats.wins++;
            await chrome.storage.local.set({ [STORAGE_KEY]: stats });
            return stats;
        };
        // Serialize writes in this tab, and across same-origin tabs when Web Locks is available.
        const resultPromise = pending.then(() => window.navigator?.locks
            ? window.navigator.locks.request(STORAGE_KEY, write) : write());
        pending = resultPromise.catch(() => {});
        return resultPromise;
    }

    window.chessHelperStats = { addGame, getStats, matchResult, parseRating, parseRatingChange };
})();
