"""Playwright end-to-end verification and screenshot generator for Second Life."""
import functools, http.server, os, pathlib, socketserver, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
OUT = ROOT / 'tests' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=str(DOCS))
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, f'http://127.0.0.1:{port}/'


def run():
    httpd, url = serve()
    errors = []
    bad_responses = []
    try:
        with sync_playwright() as p:
            exe = pathlib.Path(os.environ.get('LOCALAPPDATA', '')) / 'ms-playwright/chromium-1255/chrome-win64/chrome.exe'
            browser = p.chromium.launch(executable_path=str(exe) if exe.exists() else None)

            # Desktop check + hero screenshot (~1600x1067)
            ctx = browser.new_context(viewport={'width': 1600, 'height': 1067}, device_scale_factor=1)
            page = ctx.new_page()
            page.on('console', lambda m: errors.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
            page.on('response', lambda r: bad_responses.append(f'{r.status} {r.url}') if r.status >= 400 else None)

            page.goto(url, wait_until='networkidle')
            page.wait_for_selector('.summary-card', timeout=10000)

            # Verify zero horizontal overflow at desktop
            overflow = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            assert overflow <= 0, f'Desktop overflow {overflow}px'

            # Verify canvas actually rendered non-uniform ink pixels (carved shape present)
            distinct = page.evaluate('''() => {
              const c = document.getElementById('part-canvas').getContext('2d');
              const d = c.getImageData(100, 80, 600, 300).data;
              const seen = new Set();
              for (let i = 0; i < d.length; i += 400) seen.add(`${d[i]},${d[i+1]},${d[i+2]}`);
              return seen.size;
            }''')
            assert distinct >= 3, f'Canvas appears blank (distinct samples={distinct})'

            # Default is now HDPE (showing larger recycled silhouette!)
            page.screenshot(path=str(DOCS / 'screenshot.png'))
            page.screenshot(path=str(OUT / 'desk-hdpe.png'))

            # The page's question is answered in words, and the words match the cards.
            answer = page.locator('#answer').inner_text()
            stamp = page.locator('[data-material="hdpe"] .mat-stamp').inner_text()
            assert answer.startswith('Recycled wins.') and stamp in answer, f'{answer!r} does not match {stamp!r}'

            # Test Side-by-side split view and PP card click
            page.locator('[data-view="split"]').click()
            page.screenshot(path=str(OUT / 'desk-split.png'))
            page.locator('[data-view="overlay"]').click()
            page.locator('[data-material="pp"]').click()
            assert 'PP' in page.locator('#part-spec').inner_text()
            page.screenshot(path=str(OUT / 'desk-pp.png'))
            page.locator('[data-material="hdpe"]').click()
            spec_hdpe = page.locator('#part-spec').inner_text()
            assert 'HDPE' in spec_hdpe

            # Toggle shared carbon rule
            page.locator('[data-rule="shared"]').click()
            assert page.locator('[data-rule="shared"]').get_attribute('aria-pressed') == 'true'

            # Adjust force slider
            page.locator('#force-slider').fill('320')
            page.locator('#force-slider').dispatch_event('input')
            assert '320 N' in page.locator('#force-out').inner_text()

            # Switch to Bike rack arm and Footbridge beam
            page.locator('[data-part="rack"]').click()
            assert 'Bike rack arm' in page.locator('#part-title').inner_text()
            page.locator('[data-part="bridge"]').click()
            assert 'Small footbridge beam' in page.locator('#part-title').inner_text()
            page.screenshot(path=str(OUT / 'desk-bridge.png'))

            # Keyboard move load pin on bracket -> should run Web Worker
            page.locator('[data-part="bracket"]').click()
            pin = page.locator('.pin-load')
            pin.focus()
            assert '210 / 210' in page.locator('#findings-summary').inner_text()
            page.keyboard.press('ArrowLeft')
            page.wait_for_selector('.cards-stack.updating', timeout=5000)
            assert 'Working out the new shape' in page.locator('#answer').inner_text()
            assert page.locator('.mat-card').count() == 4
            page.wait_for_function("document.getElementById('solve-status').textContent.includes('Carving')", timeout=60000)
            # Move onto support 1 while the worker is running. No old job may publish.
            pin.evaluate("""p => { for(let i=0;i<11;i++) p.dispatchEvent(new KeyboardEvent(
                'keydown',{key:'ArrowLeft',shiftKey:true,bubbles:true})); }""")
            assert 'on a support' in page.locator('#solve-status').inner_text()
            assert 'wins' not in page.locator('#answer').inner_text()
            assert page.locator('.mat-card').count() == 0
            page.locator('#reset-pins').click()
            assert page.locator('.mat-card').count() == 4
            started = time.monotonic()
            pin.press('ArrowLeft')
            page.wait_for_function("document.getElementById('solve-status').textContent.includes('Solved custom pins')", timeout=120000)
            assert 'wins' in page.locator('#answer').inner_text(), 'no answer after the new shape was solved'
            print(f'Completed six custom fills in {time.monotonic()-started:.1f}s')
            assert page.locator('.mat-card').count() == 4

            # Reset pins
            page.locator('#reset-pins').click()
            assert 'Loaded precomputed' in page.locator('#solve-status').inner_text()

            # Mobile 320px, 375px and 390px checks
            for vw in (320, 375, 390):
                mctx = browser.new_context(viewport={'width': vw, 'height': 844 if vw == 390 else 740})
                mpage = mctx.new_page()
                mpage.on('pageerror', lambda e: errors.append(f'mobile {vw} pageerror: {e}'))
                mpage.goto(url, wait_until='networkidle')
                mpage.wait_for_selector('.mat-card', timeout=10000)
                mov = mpage.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                assert mov <= 0, f'Mobile {vw}px overflow: {mov}px'
                if vw in (320, 390):
                    mpage.screenshot(path=str(OUT / f'phone-{vw}.png'))
                mctx.close()

            ctx.close()
            browser.close()
    finally:
        httpd.shutdown()

    assert not errors, f'Browser errors: {errors}'
    assert not bad_responses, f'HTTP errors: {bad_responses}'
    print('All browser checks passed (desktop 1600x1067, mobile 320/375px, live worker solve, 0 errors).')


if __name__ == '__main__':
    run()
