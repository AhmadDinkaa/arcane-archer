"""Production browser smoke: playwright, Chromium; see README. No state injection."""
from __future__ import annotations

import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright


def run(page, url: str, screenshots: Path | None):
    failures = []
    page.on('pageerror', lambda error: failures.append(str(error)))
    page.on('requestfailed', lambda request: failures.append(request.url))
    page.on('response', lambda response: failures.append(response.url) if response.status >= 400 else None)
    page.on('console', lambda message: failures.append(message.text) if message.type == 'error' else None)
    page.goto(url, wait_until='load')
    shell = page.locator('#game')

    def snap(name: str):
        if screenshots:
            page.screenshot(path=str(screenshots / (name + '.png')))

    def wait(state, stage=None):
        match = '#game[data-state="' + state + '"]'
        if stage is not None:
            match += '[data-stage="' + str(stage) + '"]'
        page.wait_for_selector(match, timeout=15000)
        assert not failures, failures

    def draw(dx, dy):
        limit = float(shell.get_attribute('data-limit'))
        x = page.viewport_size['width'] * .46
        y = page.viewport_size['height'] * .45
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - dx * limit, y + dy * limit, steps=5)

    def count():
        return int(page.locator('#ammo-count').text_content())

    def fire(dx, dy):
        initial = count()
        draw(dx, dy)
        page.mouse.up()
        assert count() == initial - 1, (count(), initial - 1)

    wait('ready', 1)
    page.wait_for_timeout(750)
    assert count() == 12
    snap('opening')
    draw(.04, .02)
    page.mouse.up()
    assert count() == 12
    draw(.8, .35)
    page.wait_for_timeout(300)
    snap('aim')
    page.mouse.up()
    wait('impact', 1)
    page.wait_for_timeout(340)
    snap('perfect')
    wait('ready', 2)
    page.wait_for_timeout(450)
    snap('spires')
    fire(.75, .16)  # right at the second chapter's obstacle
    wait('ready', 2)
    fire(.7, .52)
    wait('ready', 2)
    fire(.86, .34)
    wait('ready', 3)
    page.wait_for_timeout(550)
    snap('warden')
    for _ in range(2):
        fire(.78, .45)
        wait('ready', 3)
    fire(.78, .45)
    wait('won', 3)
    assert page.locator('#hits').text_content() == '6'
    assert page.locator('#crits').text_content() == '6'
    assert count() == 5
    assert not page.locator('#cta').is_visible()
    page.wait_for_timeout(720)
    snap('victory')
    page.locator('#replay').click()
    wait('ready', 1)
    assert count() == 12
    print('PASS: all stages, obstacle, perfects, victory and replay', flush=True)
    # Twelve harmless short arcs. The twelfth arrow must resolve to lose.
    for i in range(12):
        fire(.2, 0)
        wait('ready' if i < 11 else 'lost', 1)
    assert count() == 0
    page.wait_for_timeout(720)
    snap('defeat')
    page.locator('#replay').click()
    wait('ready', 1)
    assert count() == 12
    assert not failures, failures
    print('PASS: depletion, defeat, replay, no console or network errors', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--chromium')
    parser.add_argument('--screenshots', type=Path)
    options = parser.parse_args()
    if options.screenshots:
        options.screenshots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=options.chromium,
                                      args=['--enable-unsafe-swiftshader'])
        try:
            run(browser.new_page(viewport={'width': 1280, 'height': 720}),
                options.url, options.screenshots)
        finally:
            browser.close()
