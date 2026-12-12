"""Pixel-level Chromium regression for a visible but unfocused Arcane Archer.

Run from repo root after npm run build:
    python -m pip install playwright pillow
    python -m playwright install chromium
    python scripts/resize_regression.py
Optional: --dist PATH --screenshots DIR --chromium PATH --software
--expect-bug is only for demonstrating the regression on the original 1.0.0.
"""
import argparse
import functools
import http.server
import io
from pathlib import Path
import threading
from contextlib import contextmanager

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

# Give another element real focus without covering the game or hiding the tab.
# This reproduces the visible+blurred condition of resizing through DevTools.
HOST = b"""<!doctype html><style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}
button{position:absolute;left:-500px}</style>
<button>Focus outside game</button><iframe name="game" src="/"></iframe>"""


class Server(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/resize-host':
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.send_header('Content-Length', str(len(HOST)))
        self.end_headers()
        self.wfile.write(HOST)

    def log_message(self, *args):
        pass


@contextmanager
def serve(dist):
    if not (dist / 'index.html').is_file():
        raise FileNotFoundError('Missing dist/index.html: run npm run build.')
    handler = functools.partial(Server, directory=str(dist))
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        t = threading.Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/resize-host'
        finally:
            server.shutdown()
            t.join()


class Check:
    def __init__(self, browser, url, folder, dpr=1):
        self.out = folder
        if folder:
            folder.mkdir(parents=True, exist_ok=True)
        self.errors = []
        self.page = p = browser.new_page(
            viewport={'width': 960, 'height': 540}, device_scale_factor=dpr)
        p.on('pageerror', lambda err: self.errors.append(str(err)))
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        p.on('response', lambda r: self.errors.append(r.url) if r.status >= 400 else None)
        p.goto(url)
        self.game = f = p.frame(name='game')
        f.wait_for_selector('#game[data-state="ready"]')
        f.evaluate("""() => {
            window.focusTrace = [];
            for (const type of ['focus','blur','visibilitychange']) {
                window.addEventListener(type, e => focusTrace.push([type, e.isTrusted]));
            }
        }""")
        self.focus(True)
        p.wait_for_timeout(700)

    def focus(self, inside):
        self.page.focus('iframe' if inside else 'button')
        self.game.wait_for_function('yes => document.hasFocus() === yes && !document.hidden',
                                    arg=inside, timeout=3000)
        if not inside:
            assert self.game.evaluate('focusTrace.at(-1)[0] === "blur" && focusTrace.at(-1)[1]')

    def state(self):
        return self.game.evaluate("""() => {
            const panel = document.querySelector('#game');
            return [panel.dataset.state, +panel.dataset.stage,
                    +document.querySelector('#ammo-count').textContent];
        }""")

    def size(self, w, h):
        self.page.set_viewport_size({'width': w, 'height': h})
        self.game.wait_for_function("""([w,h]) => innerWidth === w && innerHeight === h &&
            Math.abs(document.querySelector('canvas').getBoundingClientRect().width - w) < 1 &&
            Math.abs(document.querySelector('canvas').getBoundingClientRect().height - h) < 1""",
            arg=[w, h], timeout=5000)

    def photo(self, label, *, blank=False, focused=False):
        # Test composited pixels, not readPixels() on a discarded WebGL buffer.
        # The horizontal strip excludes the static HTML HUD and hint.
        self.page.wait_for_timeout(90)
        data = self.page.screenshot(scale='css')
        if self.out:
            (self.out / f'{label}.png').write_bytes(data)
        image = Image.open(io.BytesIO(data)).convert('RGB')
        w, h = image.size
        assert (w, h) == tuple(self.page.viewport_size[k] for k in ('width', 'height'))
        stat = ImageStat.Stat(image.crop((w//10, round(h*.43), w*9//10, round(h*.60))))
        mean, variation = stat.mean[2], stat.stddev[2]
        assert self.game.evaluate('document.hasFocus()') == focused
        assert self.game.evaluate('document.visibilityState') == 'visible'
        assert self.game.locator('#ammo-count').is_visible()
        print(f'{label:20s} {w}x{h} blue mean={mean:.1f} std={variation:.1f}',
              self.state(), flush=True)
        if blank:
            assert mean < 70 and variation < 5, 'Baseline did not show a blank scene'
        else:
            assert mean > 75 and variation > 6, 'Scene blank or missing artwork'
        assert not self.errors, self.errors

    def probe(self, expect_bug):
        self.photo('start', focused=True)
        self.focus(False)
        self.photo('blur-no-resize')
        self.size(390, 844)
        self.photo('blur-portrait', blank=expect_bug)
        self.size(844, 390)
        self.photo('blur-landscape', blank=expect_bug)
        if expect_bug:
            # An actual click that restores focus, not a restart.
            self.game.locator('#sound').click()
            self.photo('after-click', focused=True)
            assert self.state() == ['ready', 1, 12]
            print('REPRODUCED: HUD survives, WebGL scene is blank until focus returns.')
            return
        # Exercise a continuous resize sequence rather than just the two
        # endpoints. Check actual pixels while document.hasFocus() is false.
        for i in range(13):
            self.size(820 - i * 37, 398 + i * 31)
            self.photo(f'paused-{i:02d}')
            assert self.state() == ['ready', 1, 12]
        self.focus(True)
        self.photo('after-focus', focused=True)

    def shoot(self):
        limit = float(self.game.locator('#game').get_attribute('data-limit'))
        x, y = self.game.evaluate('[innerWidth * .64, innerHeight * .46]')
        mouse = self.page.mouse
        mouse.move(x, y)
        mouse.down()
        mouse.move(x - limit * .80, y + limit * .35, steps=3)
        mouse.up()

    def wait(self, phase, stage):
        self.game.wait_for_selector(f'#game[data-state="{phase}"][data-stage="{stage}"]',
                                    timeout=15000)

    def play(self):
        # Stop a real in-flight shot with trusted blur. Give it more wall
        # time than a normal flight/impact: resize must not run simulation.
        self.size(900, 550)
        self.shoot()
        self.wait('flight', 1)
        self.focus(False)
        for label, w, h in [('flight-tall', 390, 844), ('flight-wide', 844, 390)]:
            self.size(w, h)
            self.photo(label)
            assert self.state() == ['flight', 1, 11]
        self.page.wait_for_timeout(1400)
        assert self.state() == ['flight', 1, 11]
        self.focus(True)
        self.wait('impact', 1)
        self.focus(False)
        assert self.game.locator('#perfect').is_visible()
        for label, w, h in [('perfect-tall', 380, 760), ('perfect-wide', 760, 380)]:
            self.size(w, h)
            self.photo(label)
        self.page.wait_for_timeout(1450)
        assert self.state() == ['impact', 1, 11]
        self.focus(True)
        self.wait('ready', 2)
        assert self.state() == ['ready', 2, 11]
        self.photo('next-stage', focused=True)
        self.game.locator('#restart').click()
        self.wait('ready', 1)
        self.shoot()
        self.wait('flight', 1)
        self.size(390, 844)
        self.wait('impact', 1)
        assert self.game.locator('#perfect').is_visible()
        self.size(844, 390)
        self.wait('ready', 2)
        self.photo('active-resize', focused=True)
        assert self.state() == ['ready', 2, 11]
        print('PASS: visible during blur, both rotations, paused/active flight and Perfect Shot.')



if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--dist', type=Path, default=Path(__file__).resolve().parents[1]/'dist')
    ap.add_argument('--chromium')
    ap.add_argument('--software', action='store_true')
    ap.add_argument('--screenshots', type=Path)
    ap.add_argument('--dpr', type=float, default=1)
    ap.add_argument('--expect-bug', action='store_true')
    args = ap.parse_args()
    flags = ['--enable-unsafe-swiftshader'] if args.software else []
    with serve(args.dist.resolve()) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=flags)
        print('Chromium', browser.version, flush=True)
        try:
            check = Check(browser, url, args.screenshots, args.dpr)
            check.probe(args.expect_bug)
            if not args.expect_bug:
                check.play()
        finally:
            browser.close()
