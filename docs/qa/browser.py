"""Independent browser regression checks for dist/. See docs/QA_RU.md."""
import argparse
import functools
import http.server
import threading
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright

DIST = Path(__file__).resolve().parents[2] / 'dist'


class Assets(http.server.SimpleHTTPRequestHandler):
    """Serve the production files under a nested URL, like a project page."""

    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/arcade'))

    def log_message(self, *args):
        pass


@contextmanager
def host():
    if not (DIST / 'index.html').is_file():
        raise FileNotFoundError('Run npm run build first.')
    handler = functools.partial(Assets, directory=str(DIST))
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/arcade/'
        finally:
            server.shutdown()
            thread.join()


class Session:
    """Read public DOM state, not Pixi internals or a patched model."""

    def __init__(self, browser, url, width, height, touch=False):
        self.touch = touch
        self.errors = []
        self.context = browser.new_context(
            viewport={'width': width, 'height': height},
            has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1,
        )
        self.page = p = self.context.new_page()
        self.cdp = self.context.new_cdp_session(p)
        p.on('pageerror', lambda e: self.errors.append(str(e)))
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        p.on('response', lambda r: self.errors.append(r.url) if r.status >= 400 else None)
        p.on('requestfailed', lambda r: self.errors.append(r.url))
        p.goto(url)
        self.wait('ready', 1)
        p.locator('canvas').wait_for(state='visible')
        p.evaluate('document.fonts.ready')
        p.wait_for_timeout(650)
        assert self.ammo() == 12

    def wait(self, state, stage=None):
        selector = f'#game[data-state="{state}"]'
        if stage:
            selector += f'[data-stage="{stage}"]'
        self.page.locator(selector).wait_for(state='attached')
        assert not self.errors, self.errors

    def ammo(self):
        return int(self.page.locator('#ammo-count').text_content())

    def resize(self, width, height):
        self.page.set_viewport_size({'width': width, 'height': height})
        self.page.wait_for_timeout(230)

    def finger(self, kind, x=None, y=None):
        points = [] if x is None else [dict(x=x, y=y, id=1, radiusX=3, radiusY=3, force=.85)]
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

    def move(self, dx, dy, hold=False):
        page = self.page
        limit = float(page.locator('#game').get_attribute('data-limit'))
        x = round(page.viewport_size['width'] * .64)
        y = round(page.viewport_size['height'] * .46)
        ex, ey = round(x - dx * limit), round(y + dy * limit)
        if self.touch:
            self.finger('touchStart', x, y)
            for i in range(1, 5):
                self.finger('touchMove', x + (ex-x)*i/4, y + (ey-y)*i/4)
        else:
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(ex, ey, steps=4)
        if not hold:
            self.release()

    def release(self):
        if self.touch:
            self.finger('touchEnd')
        else:
            self.page.mouse.up()

    def restart(self):
        self.page.locator('#restart').click()
        self.wait('ready', 1)

    def full_reset(self):
        self.wait('ready', 1)
        assert self.ammo() == 12
        assert self.page.locator('#power').is_hidden()


def desktop(s):
    p = s.page
    s.move(.02, .01)
    s.full_reset()
    s.move(.80, .35, hold=True)
    p.keyboard.press('Escape')
    s.release()
    s.full_reset()
    s.move(.80, .35, hold=True)
    p.evaluate("window.dispatchEvent(new Event('blur'))")
    s.release()
    p.evaluate("window.dispatchEvent(new Event('focus'))")
    s.full_reset()
    s.move(.80, .35, hold=True)
    s.resize(756, 1010)
    s.release()
    s.full_reset()
    s.resize(1152, 720)
    s.move(.80, .35)
    s.wait('impact')
    s.restart()
    p.wait_for_timeout(2500)
    s.full_reset()
    s.move(.80, .35)
    s.wait('flight')
    s.resize(390, 844)
    s.wait('ready', 2)
    assert s.ammo() == 11
    s.resize(1152, 720)
    s.restart()
    s.move(.32, -.2)
    s.wait('flight')
    p.mouse.click(645, 300)
    p.mouse.click(630, 295)
    s.wait('ready', 1)
    assert s.ammo() == 11


def touch(s):
    s.move(.8, .35, hold=True)
    s.finger('touchCancel')
    s.full_reset()
    s.move(.8, .35)
    s.wait('flight')
    s.resize(760, 360)
    s.wait('ready', 2)
    assert s.ammo() == 11 and s.page.evaluate('scrollX === 0 && scrollY === 0')
    s.move(.70, .52)
    s.wait('ready', 2)
    assert s.ammo() == 10
    s.resize(390, 844)
    s.move(.86, .34)
    s.wait('ready', 3)
    for i in range(3):
        s.move(.78, .45)
        s.wait('ready' if i < 2 else 'won', 3)
    assert s.ammo() == 6
    assert s.page.locator('#crits').text_content() == '6'
    s.page.locator('#replay').tap()
    s.full_reset()
    for i in range(12):
        s.move(.2, -.15)
        s.wait('ready' if i < 11 else 'lost', 1)
    assert s.ammo() == 0
    s.page.locator('#replay').tap()
    s.full_reset()


def stress(s):
    def counts():
        s.cdp.send('HeapProfiler.collectGarbage')
        return s.cdp.send('Memory.getDOMCounters') | {
            'canvases': s.page.locator('canvas').count(),
            'buttons': s.page.locator('button').count(),
        }

    s.restart()
    s.page.wait_for_timeout(350)
    before = counts()
    for i in range(30):
        if i % 5 == 0:
            s.move(.8, .35)
            s.wait('flight')
        s.page.keyboard.press('r')
        s.full_reset()
    s.page.wait_for_timeout(1600)
    after = counts()
    print('CDP counts:', before, '=>', after)
    assert before['canvases'] == after['canvases'] == 1
    assert before['buttons'] == after['buttons']
    assert after['jsEventListeners'] <= before['jsEventListeners'] + 5


def layout(s):
    sizes = [(320, 568), (360, 740), (390, 844), (768, 1024), (568, 320),
             (844, 390), (1024, 768), (1366, 768), (430, 430), (1440, 500),
             (320, 320), (360, 400)]
    for w, h in sizes:
        s.resize(w, h)
        assert s.page.evaluate("""() => {
            const box = document.querySelector('canvas').getBoundingClientRect();
            const buttons = [...document.querySelectorAll('button')]
                .filter(b => b.offsetHeight && b.offsetWidth);
            return Math.abs(box.width - innerWidth) <= 1 &&
                Math.abs(box.height - innerHeight) <= 1 &&
                document.documentElement.scrollWidth <= innerWidth + 1 &&
                document.documentElement.scrollHeight <= innerHeight + 1 &&
                buttons.every(b => {
                    const r = b.getBoundingClientRect();
                    return r.left >= -1 && r.top >= -1 &&
                        r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
                });
        }"""), (w, h)


def perf(s):
    p = s.page
    for label in ['game', 'about:blank']:
        if label == 'about:blank':
            p.goto(label)
        p.wait_for_timeout(900)
        stamps = p.evaluate("""async () => {
            const values = [], start = performance.now();
            await new Promise(resolve => {
                function frame(t) {
                    values.push(t);
                    if (t - start > 5000) resolve();
                    else requestAnimationFrame(frame);
                }
                requestAnimationFrame(frame);
            });
            return values;
        }""")
        intervals = sorted(b-a for a, b in zip(stamps, stamps[1:]))
        duration = stamps[-1] - stamps[0]
        print(label, 'rAF/s:', round(1000 * len(intervals) / duration, 2),
              'p95 ms:', round(intervals[int(.95 * (len(intervals)-1))], 1),
              'sample ms:', round(duration))


if __name__ == '__main__':
    cases = {'layout': (layout, 1280, 720), 'desktop': (desktop, 1152, 720),
             'touch': (touch, 360, 767), 'stress': (stress, 840, 480),
             'perf': (perf, 960, 540)}
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', choices=list(cases))
    parser.add_argument('--chromium', help='Optional path to Chromium')
    parser.add_argument('--software', action='store_true', help='Allow software WebGL')
    args = parser.parse_args()
    flags = ['--enable-unsafe-swiftshader'] if args.software else []
    with host() as url, sync_playwright() as api:
        for name, (run, width, height) in cases.items():
            if args.only and args.only != name:
                continue
            browser = api.chromium.launch(executable_path=args.chromium, args=flags)
            print(name, 'Chromium', browser.version, flush=True)
            try:
                session = Session(browser, url, width, height, touch=name == 'touch')
                run(session)
                assert not session.errors, session.errors
                print('PASS:', name, flush=True)
            finally:
                browser.close()
