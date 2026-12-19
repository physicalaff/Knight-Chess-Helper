/* A real MV3 browser smoke test. Never downloads a browser, uses a signed-in
 * profile or contacts a game service. Run against the exact release ZIP. */
'use strict';
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

async function main() {
    const n=process.argv.indexOf('--zip');
    if(n===-1 || !process.argv[n+1]) throw Error('Usage: node tests/extension-smoke.cjs --zip /path/to/zip');
    let chromium;
    try{ ({chromium}=require('playwright')); }
    catch{ throw Error('Playwright and an existing extension-capable Chromium are required; nothing was installed.'); }
    const zip=path.resolve(process.argv[n+1]);
    const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'knight-extension-smoke-'));
    const ext=path.join(tmp,'extension'), userData=path.join(tmp,'profile');
    let context;
    try {
        await fs.mkdir(ext);
        execFileSync('python3',['-c',[
            'import pathlib,sys,zipfile',
            'p=pathlib.Path(sys.argv[2]).resolve()',
            'with zipfile.ZipFile(sys.argv[1]) as z:',
            ' for f in z.infolist():',
            '  dest=(p/f.filename).resolve()',
            '  assert dest.is_relative_to(p) and not f.is_dir() and not dest.exists()',
            '  dest.parent.mkdir(parents=True,exist_ok=True)',
            '  dest.write_bytes(z.read(f))'
        ].join('\n'),zip,ext]);
        context=await chromium.launchPersistentContext(userData,{
            headless:true, channel:'chromium', executablePath:process.env.KNIGHT_CHROMIUM || undefined,
            viewport:{width:1280,height:800},deviceScaleFactor:1, locale:'en-US', acceptDownloads:true,
            args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-networking'],
        });
        const errors=[],network=[],externalAttempts=[];
        // Only allow fake page navigations served UNCONDITIONALLY from memory.
        // All other HTTP(S), including any external asset/request, is blocked.
        const fixtures = new Set(['/game/live/42','/play/computer','/game/daily/11','/analysis']);
        await context.route(/^https?:/, async route=>{
            const req=route.request(), url=new URL(req.url());
            if(req.isNavigationRequest() && req.resourceType()==='document' && url.origin==='https://www.chess.com' && fixtures.has(url.pathname)) {
                return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Offline web fixture</title><p id="marker">fixture only</p>'});
            }
            externalAttempts.push(req.url());
            return route.abort();
        });
        const worker=context.serviceWorkers().find(w=>w.url().endsWith('/background.js'))
            || await context.waitForEvent('serviceworker',{predicate:w=>w.url().endsWith('/background.js'),timeout:18000});
        const origin=new URL(worker.url()).protocol+'//'+new URL(worker.url()).host;
        const manifest=await worker.evaluate(()=>chrome.runtime.getManifest());
        assert.equal(manifest.version,'1.4.0');
        for(const k of ['permissions','host_permissions','content_scripts','web_accessible_resources','externally_connectable']) assert.ok(!manifest[k],k);
        const host=await context.newPage();
        for(const pathname of fixtures){
            await host.goto('https://www.chess.com'+pathname);
            assert.equal(await host.locator('#marker').textContent(),'fixture only');
            assert.equal(await host.locator('#ch-root,#ch-panel,#ch-analysis-panel').count(),0);
            await host.evaluate(()=>history.pushState({},'','/game/live/42'));
            assert.equal(await host.locator('#ch-root,#ch-panel,#ch-analysis-panel').count(),0);
        }
        const page=await context.newPage();page.on('pageerror',err=>errors.push(err.message));
        page.on('request',req=>network.push(req.url()));
        const url=origin+'/review.html';
        await page.goto(url);
        const input=page.locator('#ch-pgn'), results=page.locator('#ch-analysis-results');
        const go=page.locator('#ch-start-analysis-btn'), text=page.locator('#ch-review-message');
        await page.locator('#ch-panel').waitFor({state:'visible'});
        await input.fill('1.e4 e5 *'); assert.equal(await page.locator('#ch-pgn-example').isDisabled(),true);
        await go.click(); assert.match(await text.textContent(),/finished game/); assert.equal(await results.isVisible(),false);
        await page.locator('#ch-pgn-clear').click();
        await page.locator('#ch-pgn-example').click();
        const sample=await input.inputValue(); assert.match(sample,/Qxf7#/);
        assert.equal(await results.isVisible(),false);
        await input.fill('[White "PrivateWhite"]\n[Black "PrivateBlack"]\n\n'+sample);
        await page.locator('#ch-depth').selectOption('7');await go.click();
        await results.waitFor({state:'visible', timeout:45000});
        assert.equal(await text.textContent(),'PGN · Plies 7 · Depth 7');
        assert.equal(await page.locator('.kr-move').count(),7);
        assert.equal(await page.locator('#ch-diagram rect').count(),64);
        await page.locator('.kr-move').last().click();
        assert.match(await page.locator('#ch-coach').textContent(),/Checkmate/);
        await page.locator('#ch-filter-side').selectOption('b');
        assert.equal(await page.locator('.kr-move').count(),3);
        await page.locator('#ch-filter-side').selectOption('');
        await page.locator('.kr-move').nth(5).click();
        if(process.env.KNIGHT_SCREENSHOT){
            await page.evaluate(()=>window.scrollTo(0,0));
            await page.screenshot({path:process.env.KNIGHT_SCREENSHOT});
        }
        const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#ch-export-pgn').click()]);
        const exported=await fs.readFile(await download.path(),'utf8');
        assert.match(exported,/\[%eval /); assert.match(exported,/Qxf7#/);assert.doesNotMatch(exported,/PrivateWhite|PrivateBlack/);
        await page.locator('#language').selectOption('ru');
        assert.equal(await page.locator('html').getAttribute('lang'),'ru');
        assert.match(await input.inputValue(),/PrivateWhite/);
        await page.locator('#ch-depth').selectOption('12');
        await go.click(); await page.locator('#ch-cancel-review').click();
        assert.match(await text.textContent(),/остановлен/); assert.equal(await results.isVisible(),false);
        await go.click(); await page.evaluate(()=>{location.hash='not-review';});
        await page.locator('#ch-panel').waitFor({state:'hidden'});
        assert.equal(await page.locator('.kr-move').count(),0);
        await page.goto(url);
        assert.equal(await input.inputValue(),'');
        assert.equal(await page.locator('html').getAttribute('lang'),'ru');
        const persisted=await page.evaluate(()=>Object.keys(localStorage).sort());
        assert.deepEqual(persisted,['knight-review-language']);
        assert.deepEqual(externalAttempts,[]); assert.deepEqual(errors,[]);
        assert.ok(network.every(u=>u.startsWith(origin+'/')||u.startsWith('blob:')),network.join('\n'));
        console.log('PASS: real MV3 document, bundled WASM, seven-ply review, export, navigation/cancel, private settings and untouched instrumented offline web pages.');
    } finally {try {await context?.close();} finally {await fs.rm(tmp,{recursive:true,force:true});}}
}
main().catch(e=>{ console.error(e.message); process.exitCode=1; });
