/* The analysis UI lives only in the extension's top-level review document.
 * Data enters through an explicit PGN import. There is no live-board adapter. */
const KnightReview = (() => {
    const S = KnightStudy;
    const tr = (ru, en) => appConfig.lang === 'ru' ? ru : en;
    const names = () => tr(['Лучший', 'Отличный', 'Хороший', 'Неточность', 'Ошибка', 'Зевок'],
        ['Best', 'Excellent', 'Good', 'Inaccuracy', 'Mistake', 'Blunder']);
    const label = grade => names()[KnightAnalysis.grades.indexOf(grade)];
    let job = null;
    const start = () => $('ch-start-analysis-btn');
    const message = text => { $('ch-review-message').textContent = text; };

    function html() {
        return `<section id="ch-analysis-panel">
            <div class="kr-tools">
                <select id="ch-depth" aria-label="${tr('Глубина','Depth')}">
                    <option value="7">${tr('Быстро','Quick')} · 7</option>
                    <option value="10" selected>${tr('Стандарт','Standard')} · 10</option>
                    <option value="12">${tr('Глубоко','Deep')} · 12</option>
                </select>
                <button id="ch-pgn-toggle" aria-expanded="true">PGN</button>
                <button id="ch-start-analysis-btn">${tr('Разобрать','Review game')}</button>
                <button id="ch-cancel-review" class="hidden">${tr('Отменить','Cancel')}</button>
            </div>
            <div id="ch-pgn-box">
                <textarea id="ch-pgn" aria-label="PGN" maxlength="100000" spellcheck="false"
                    placeholder="${tr('Вставьте PGN одной партии','Paste one game in PGN')}&#10;1. e4 e5 2. Nf3 Nc6 …"></textarea>
                <button id="ch-pgn-example">${tr('Вставить пример партии','Use a sample game')}</button>
                <button id="ch-pgn-clear">${tr('Очистить','Clear PGN')}</button>
            </div>
            <div id="ch-analysis-progress" class="hidden" role="status">
                <div id="ch-analysis-progress-text"></div>
                <progress id="ch-review-progress"></progress>
            </div>
            <p id="ch-review-message" role="status">${tr('Вставьте PGN с результатом партии и нажмите «Разобрать». Движок считает локально.',
                'Paste a PGN with a game result, then choose Review game. The engine runs locally.')}</p>
            <div id="ch-analysis-results" class="hidden">
                <div class="kr-summary">${['white','black'].map((side,i) => `<div>
                    <span class="kr-piece ${side}"></span>
                    <span>${i ? tr('Чёрные','Black') : tr('Белые','White')}<small id="ch-elo-${side}"></small></span>
                    <strong id="ch-acc-${side}" title="${tr('Точность','Accuracy')}"></strong>
                </div>`).join('')}</div>
                <div id="ch-chart" title="${tr('Выберите ход на графике','Select a move on the chart')}"></div>
                <div class="kr-focus">
                    <div id="ch-diagram"></div>
                    <div id="ch-coach" aria-live="polite"></div>
                </div>
                <div class="kr-nav">
                    <button id="ch-prev" aria-label="${tr('Назад','Previous')}">←</button>
                    <span id="ch-index" tabindex="-1"></span>
                    <button id="ch-next" aria-label="${tr('Вперёд','Next')}">→</button>
                    <button id="ch-critical">${tr('К ошибке','Next mistake')}</button>
                </div>
                <div class="kr-filters">
                    <select id="ch-filter-side" aria-label="${tr('Сторона','Side')}">
                        <option value="">${tr('Обе стороны','Both sides')}</option>
                        <option value="w">${tr('Белые','White')}</option>
                        <option value="b">${tr('Чёрные','Black')}</option>
                    </select>
                    <select id="ch-filter-grade" aria-label="${tr('Оценка хода','Move grade')}">
                        <option value="">${tr('Все ходы','All moves')}</option>
                        <option value="issues">${tr('Ошибки и зевки','Mistakes & blunders')}</option>
                        ${KnightAnalysis.grades.map(g => `<option value="${g}">${label(g)}</option>`).join('')}
                    </select>
                </div>
                <div id="ch-analysis-moves-list"></div>
                <details><summary>${tr('Статистика и точность','Statistics and accuracy')}</summary>
                <div id="ch-counts"></div><p>${t('review_elo_note')}</p></details>
                <div class="kr-exports">
                <button id="ch-export-pgn">${tr('Скачать PGN','Save PGN')}</button>
                <button id="ch-copy-report">${tr('Скопировать отчёт','Copy report')}</button></div>
            </div>
        </section>`;
    }

    function diagram(fen, move, flipped) {
        const cells = [...fen.split(' ')[0].replaceAll('/', '').replace(/[1-8]/g, n => ' '.repeat(+n))];
        if (flipped) cells.reverse();
        const squares = cells.map((p, i) => {
            const col = i % 8, row = Math.floor(i / 8), x = col * 40, y = row * 40;
            const file = 'abcdefgh'[flipped ? 7 - col : col], rank = flipped ? row + 1 : 8 - row;
            const highlight = [move.slice(0, 2), move.slice(2, 4)].includes(file + rank);
            const dark = (row + col) % 2;
            const bg = highlight ? (dark ? '#d2ad54' : '#ffe59b') : dark ? '#8391b2' : '#e5e9f4';
            const white = p === p.toUpperCase();
            const glyph = '♚♛♜♝♞♟'['kqrbnp'.indexOf(p.toLowerCase())];
            return `<rect x="${x}" y="${y}" width="40" height="40" fill="${bg}"/>
                ${glyph ? `<text x="${x+20}" y="${y+32}" text-anchor="middle" fill="${white ? '#fff' : '#192034'}"
                  stroke="${white ? '#202845' : '#121628'}" stroke-width="${white ? 1.2 : 0.5}">${glyph}︎</text>` : ''}
                <g font-size="8" fill="#303955">${col === 0 ? `<text x="1" y="${y+9}">${rank}</text>` : ''}
                ${row === 7 ? `<text x="${x+34}" y="319">${file}</text>` : ''}</g>`;
        });
        return `<svg role="img" aria-label="${move}" viewBox="0 0 320 320" font-size="37">${squares.join('')}</svg>`;
    }

    function chart(moves) {
        const values = [moves[0].beforeScore, ...moves.map(m => m.score)];
        const y = s => s.mate ? (s.mate > 0 ? 3 : 77) : 40 - 37 * Math.tanh(s.eval / 4);
        const points = values.map((v, i) => (i * 480 / moves.length) + ',' + y(v)).join(' ');
        $('ch-chart').innerHTML = `<svg viewBox="0 0 480 80" preserveAspectRatio="none" aria-hidden="true">
            <rect width="480" height="80" fill="#30344c"/>
            <polygon points="0,80 ${points} 480,80" fill="#dce1fa"/>
            <path d="M0 40H480" stroke="#8289aa" stroke-dasharray="4 4"/>
            <polyline points="${points}" fill="none" stroke="#8b94fd" stroke-width="2.5"/>
            ${moves.map((m,i) => ['mistake','blunder'].includes(m.grade) ?
                `<circle cx="${(i+1)*480/moves.length}" cy="${y(m.score)}" r="4" fill="${m.grade==='blunder'?'#f65065':'#f5902c'}"/>` : '').join('')}
            <line id="ch-cursor" y1="0" y2="80" stroke="#6759dc" stroke-width="3"/>
        </svg>`;
    }

    function explanation(m) {
        const side = m.score.mate > 0 ? tr('Белые','White') : tr('Чёрные','Black');
        if (m.score.terminal) return m.score.mate ? tr('Мат.','Checkmate.') : tr('Пат.','Stalemate.');
        if (Math.abs(m.score.mate) === 1 && m.reply[0]) return tr('Мат в один ход — ', 'Mate in one — ') + m.reply[0];
        if (m.score.mate) return tr(`${side} ставят мат за ${Math.abs(m.score.mate)}.`, `${side} can mate in ${Math.abs(m.score.mate)}.`);
        if (m.beforeScore.mate && (m.beforeScore.mate > 0) === (m.color === 'w')) return tr('Упущен форсированный мат.', 'Missed a forced mate.');
        if (m.move === m.bestMove) return tr('Выбор Stockfish.', 'Stockfish’s first choice.');
        if (m.loss <= 0.035) return tr('Почти равноценный вариант.', 'Nearly as strong as the top line.');
        if (m.reply.length) return tr('Сильный ответ — ', 'Strong reply — ') + m.reply.slice(0, 3).join(' ');
        return tr('Потеря преимущества.', 'Lost ground.');
    }

    function render(moves, sourcePGN) {
        const list = $('ch-analysis-moves-list');
        const panel = $('ch-analysis-panel');
        const live = () => KnightReviewPage.allowed() && panel.isConnected;
        if (!live()) return;
        const critical = moves.flatMap((m,i) => ['mistake','blunder'].includes(m.grade) ? [i] : []);
        let index = 0;
        for (const [color, side] of [['w','white'],['b','black']]) {
            const summary = KnightAnalysis.reviewSummary(moves,color);
            $('ch-acc-' + side).textContent = summary.accuracy === null ? '—' : summary.accuracy + '%';
            $('ch-elo-' + side).textContent = summary.elo === null ? '—' : '≈ ' + summary.elo + ' Elo';
        }
        $('ch-counts').innerHTML = KnightAnalysis.grades.map(g => {
            const count = c => moves.filter(m => m.color === c && m.grade === g).length;
            return `<div><b>♔ ${count('w')}</b><span class="kr-grade ${g}">${label(g)}</span><b>${count('b')} ♚</b></div>`;
        }).join('');
        chart(moves);
        const buttons = moves.map((m,i) => {
            const row = el('button', { className: 'kr-move' });
            row.innerHTML = `<span>${m.number} <b>${m.san}</b></span><small>${m.move.toUpperCase()}</small>
                <span class="kr-grade ${m.grade}">${label(m.grade)}</span><b>${S.format(m.score)}</b>`;
            row.onclick = () => select(i);
            return row;
        });
        const side = $('ch-filter-side'), grade = $('ch-filter-grade');
        const all = moves.map((_,i)=>i);
        let visible = all;
        function filter() {
            if (!live()) return;
            visible = all.filter(i => {
                const m = moves[i];
                return (!side.value || m.color === side.value)
                    && (!grade.value || (grade.value === 'issues' ? critical.includes(i) : m.grade === grade.value));
            });
            list.replaceChildren(...visible.map(i => buttons[i]));
            if (visible.length) select(visible.includes(index) ? index : visible[0]);
            else {
                list.textContent = tr('Таких ходов нет. Измените фильтр.', 'No matching moves. Change the filter.');
                for (const id of ['ch-prev','ch-next','ch-critical']) $(id).disabled = true;
                $('ch-index').textContent = '0 / 0';
            }
        }
        side.value = grade.value = '';
        side.onchange = grade.onchange = filter;
        const stepMove = delta => {
            const i = visible[visible.indexOf(index) + delta];
            if (i !== undefined) select(i);
        };
        list.replaceChildren(...buttons);
        function select(i, step = -1) {
            if (!live()) return;
            const alternative = step >= 0;
            index = Math.max(0, Math.min(i, moves.length - 1));
            const m = moves[index];
            const position = visible.indexOf(index);
            $('ch-prev').disabled = position <= 0;
            $('ch-next').disabled = position < 0 || position === visible.length - 1;
            $('ch-critical').disabled = !visible.some(i => critical.includes(i));
            $('ch-index').textContent = (position+1) + ' / ' + visible.length;
            const x = Math.min(478, (index + 1) * 480 / moves.length);
            for (const attr of ['x1','x2']) $('ch-cursor').setAttribute(attr, x);
            let fen = m.after, highlight = m.move;
            if (alternative) {
                const game = new KnightChess.Chess(m.before);
                for (const san of m.line.slice(0, step + 1)) {
                    const move = game.move(san);
                    fen = move.after;
                    highlight = move.from + move.to;
                }
            }
            $('ch-diagram').innerHTML = diagram(fen, highlight, false);
            $('ch-coach').innerHTML = `<strong>${alternative ? tr('Вариант','Line') + ' · ' + m.line[step] : m.number + ' ' + m.san}</strong>
                ${alternative ? '' : `<span class="kr-grade ${m.grade}">${label(m.grade)}</span>`}
                ${alternative ? '' : `<div class="kr-score">${S.format(m.beforeScore)} → ${S.format(m.score)}</div>`}
                <p>${alternative ? tr('Вариант Stockfish','Stockfish line') : explanation(m)}</p>
                ${alternative || m.move !== m.bestMove ? `<button id="ch-compare">${alternative ? tr('Сыграно','Played') + ' ' + m.san : tr('Лучше','Better') + ' ' + m.bestSan}</button>` : ''}
                <div class="kr-pv" aria-label="Stockfish">${m.line.map((san,n) =>
                    `<button aria-pressed="${n === step}">${san}</button>`).join('')}</div>`;
            const pv = () => $('ch-coach').querySelectorAll('.kr-pv button');
            pv().forEach((btn, n) => {
                btn.onclick = () => {
                    select(index, n === step ? -1 : n);
                    if (live()) pv()[n]?.focus({preventScroll:true});
                };
            });
            const compare = $('ch-compare');
            if (compare) compare.onclick = () => { if (!live()) return; select(index, alternative ? -1 : 0); $('ch-compare')?.focus({preventScroll:true}); };
            for (const item of buttons) item.removeAttribute('aria-current');
            const row = buttons[index];
            row.setAttribute('aria-current','step');
            list.scrollTop = Math.max(0, position - 2) * row.offsetHeight;
        }
        $('ch-chart').onclick = e => {
            if (!live()) return;
            const rect = $('ch-chart').getBoundingClientRect();
            const i = Math.max(0, Math.round((e.clientX - rect.left) / rect.width * moves.length) - 1);
            if (!visible.includes(i)) {
                side.value = grade.value = '';
                filter();
            }
            select(i);
        };
        $('ch-prev').onclick = () => stepMove(-1);
        $('ch-next').onclick = () => stepMove(1);
        $('ch-critical').onclick = () => {
            const issues = visible.filter(i => critical.includes(i));
            if (issues.length) select(issues.find(i => i > index) ?? issues[0]);
        };
        $('ch-export-pgn').onclick = () => {
            if (!live()) return;
            try {
                const pgn = S.annotatedPGN(moves, label, sourcePGN);
                const blob = new Blob([pgn], { type:'application/x-chess-pgn;charset=utf-8' });
                const href = URL.createObjectURL(blob);
                const link = el('a', { href, download:'Knight-review.pgn' });
                link.click();
                setTimeout(() => URL.revokeObjectURL(href), 10000);
            } catch { showNotification(tr('Ошибка экспорта PGN','PGN export failed'), 'error'); }
        };
        panel.onkeydown = e => {
            if (!live()) return;
            if (e.target.closest('textarea,select,input') || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            e.stopPropagation();
            stepMove(e.key === 'ArrowRight' ? 1 : -1);
        };
        $('ch-copy-report').onclick = async () => {
            if (!live()) return;
            const report = moves.map(m => `${m.number} ${m.san} · ${label(m.grade)} · ${S.format(m.score)} · Stockfish: ${m.line.join(' ')}`);
            try {
                await navigator.clipboard.writeText(['Knight · ' + $('ch-acc-white').textContent + ' / ' + $('ch-acc-black').textContent, ...report].join('\n'));
                showNotification(tr('Отчёт скопирован','Report copied'));
            } catch { showNotification(tr('Нет доступа к буферу обмена','Clipboard unavailable'), 'error'); }
        };
        $('ch-analysis-results').classList.remove('hidden');
        select(critical[0] ?? 0);
        if (!panel.classList.contains('hidden')) $('ch-index').focus({preventScroll:true});
    }

    function busyUI(active) {
        start().disabled = active;
        start().classList.toggle('hidden', active);
        $('ch-analysis-progress').classList.toggle('hidden', !active);
        $('ch-cancel-review').classList.toggle('hidden', !active);
        for (const id of ['ch-depth','ch-pgn','ch-pgn-toggle','ch-pgn-clear']) $(id).disabled = active;
        $('ch-pgn-example').disabled = active || Boolean($('ch-pgn').value.trim());
    }

    function invalidate() {
        const previous = job;
        job = null;
        previous?.engine.close();
    }

    function cancel() {
        invalidate();
        if (!KnightReviewPage.allowed() || !start()) return;
        busyUI(false);
        message(tr('Разбор остановлен.', 'Review stopped.'));
    }

    async function run() {
        if (!KnightReviewPage.allowed() || job) return;
        const input = $('ch-pgn').value.trim();
        $('ch-analysis-results').classList.add('hidden');
        $('ch-analysis-panel').onkeydown = null;
        if (!input) {
            $('ch-pgn-box').classList.remove('hidden');
            $('ch-pgn-toggle').setAttribute('aria-expanded', 'true');
            $('ch-pgn').focus();
            return message(tr('Нужен PGN завершённой партии.', 'Paste a finished game in PGN first.'));
        }
        let fens;
        try {
            fens = S.fromFinishedPGN(input);
        } catch {
            return message(tr('Нужна запись одной завершённой партии. Проверьте ходы и результат: 1-0, 0-1 или 1/2-1/2.',
                'Use one finished game. Check its moves and result: 1-0, 0-1 or 1/2-1/2.'));
        }
        const engine = new KnightUciWorker(() => new Worker(chrome.runtime.getURL('stockfish/stockfish.js')));
        const task = job = { node: start(), engine };
        const currentJob = () => job === task && KnightReviewPage.allowed() && task.node.isConnected;
        const depth = Number($('ch-depth').value);
        const progress = $('ch-review-progress');
        progress.max = fens.length;
        progress.value = 0;
        busyUI(true);
        $('ch-pgn-box').classList.add('hidden');
        $('ch-pgn-toggle').setAttribute('aria-expanded','false');
        message('');
        const moves = [];
        let previous;
        try {
            for (const [i, fen] of fens.entries()) {
                if (!currentJob()) return;
                $('ch-analysis-progress-text').textContent = tr('Позиция ', 'Position ') + (i+1) + ' / ' + fens.length;
                const current = await engine.analyze(fen, depth, 3);
                if (!currentJob()) return;
                if (current?.cancelled) return cancel();
                if (!current || current.error || current.scored === false) throw Error('Search failed');
                if (i) {
                    const move = S.grade(fens[i-1], fen, previous, current);
                    if (!move) throw Error('Incomplete review');
                    moves.push(move);
                }
                progress.value = i+1;
                previous = current;
                if (i % 8 === 7) await new Promise(resolve => setTimeout(resolve, 0));
            }
            if (!currentJob()) return;
            render(moves, input);
            const setup = KnightAnalysis.positionKey(fens[0]) !== KnightAnalysis.positionKey(KnightChess.DEFAULT_POSITION);
            const source = 'PGN' + (setup ? tr(' с позиции ', ' from move ') + moves[0].number : '');
            message(source + ' · ' + tr('Полуходов','Plies') + ' ' + moves.length + ' · ' + tr('Глубина','Depth') + ' ' + depth);
        } catch (error) {
            if (currentJob()) message(t('review_failed'));
            console.warn('[Knight] Review:', error);
        } finally {
            engine.close();
            if (job === task) {
                job = null;
                if (KnightReviewPage.allowed() && task.node.isConnected) busyUI(false);
            }
        }
    }

    function bind() {
        if (!KnightReviewPage.allowed()) return;
        start().onclick = run;
        $('ch-cancel-review').onclick = cancel;
        $('ch-pgn-toggle').onclick = () => {
            if (!KnightReviewPage.allowed()) return;
            const hidden = $('ch-pgn-box').classList.toggle('hidden');
            $('ch-pgn-toggle').setAttribute('aria-expanded', String(!hidden));
            if (!hidden) $('ch-pgn').focus();
        };
        const input = $('ch-pgn');
        input.oninput = () => {
            if (!KnightReviewPage.allowed()) return;
            $('ch-pgn-example').disabled = Boolean(input.value.trim());
            $('ch-pgn-toggle').textContent = input.value.trim() ? '✓ PGN' : 'PGN';
            $('ch-analysis-results').classList.add('hidden');
            $('ch-analysis-panel').onkeydown = null;
            message('');
        };
        $('ch-pgn-clear').onclick = () => {
            if (!KnightReviewPage.allowed()) return;
            input.value = '';
            input.oninput();
            input.focus();
        };
        $('ch-pgn-example').onclick = () => {
            if (!KnightReviewPage.allowed() || input.value.trim()) return;
            input.value = '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';
            input.oninput();
            input.focus();
        };
    }
    return { html, bind, invalidate };
})();
