# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright==1.66.0"]
# ///
"""Smoke test for the opt-in viewport readout, without Spotify login."""

import sys

from playwright.sync_api import expect, sync_playwright


DEMO = "Try it with made-up data"


def check_viewport_debug(url):
    with sync_playwright() as p, p.chromium.launch() as browser:
        page = browser.new_page(**p.devices["Pixel 7"])
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        debug = page.locator(".viewport-debug")
        nav = page.get_by_role("navigation", name="Main")

        requested = []
        page.on("request", lambda request: requested.append(request.url))
        for query in ("", "?vvdebug=0"):
            page.goto(f"{url}/file{query}")
            expect(page.get_by_role("button", name=DEMO)).to_be_visible()
            expect(debug).to_have_count(0)
        assert not any("ViewportDebug" in request for request in requested), requested

        page.get_by_role("button", name=DEMO).tap()
        nav.get_by_role("link", name="Tracks").tap()
        expect(page).to_have_url(f"{url}/file/tracks")
        expect(page.locator(".rank-list li")).to_have_count(50)
        normal_nav = nav.bounding_box()

        page.goto(f"{url}/file?vvdebug=1")
        expect(debug).to_be_visible(timeout=3000)
        expect(debug).to_contain_text("nav: —")
        assert debug.evaluate("el => getComputedStyle(el).pointerEvents") == "none"
        page.get_by_role("button", name=DEMO).tap()
        nav.get_by_role("link", name="Tracks").tap()
        expect(page).to_have_url(f"{url}/file/tracks")
        expect(debug).to_be_visible()
        expect(page.locator(".rank-list li")).to_have_count(50)
        assert nav.bounding_box() == normal_nav, "The readout moved the tabs"

        def check_metrics():
            measurements = page.evaluate("""() => {
                const vv = window.visualViewport;
                const nav = document.querySelector('.nav-links').getBoundingClientRect();
                const layout = document.documentElement.clientHeight;
                const bottom = vv.height + vv.offsetTop;
                const probe = document.createElement('div');
                probe.style.cssText = 'position:absolute;visibility:hidden;width:0';
                document.body.append(probe);
                probe.style.height = '100dvh';
                const dvh = probe.getBoundingClientRect().height;
                probe.style.height = '100svh';
                const svh = probe.getBoundingClientRect().height;
                probe.remove();
                const f = n => String(Number(n.toFixed(2)));
                return [
                    `innerHeight: ${f(innerHeight)}`,
                    `clientHeight: ${f(layout)}`,
                    `visualViewport: ${f(vv.height)} + ${f(vv.offsetTop)} = ${f(bottom)}`,
                    `scale: ${f(vv.scale)}`,
                    `100dvh: ${f(dvh)}`,
                    `100svh: ${f(svh)}`,
                    `layout − visual bottom: ${f(layout - bottom)}`,
                    `nav top/bottom: ${f(nav.top)} / ${f(nav.bottom)}`,
                ];
            }""")
            for line in measurements:
                expect(debug).to_contain_text(line, use_inner_text=True)

        check_metrics()
        initial_text = debug.inner_text()
        page.set_viewport_size({"width": 390, "height": 630})
        check_metrics()
        assert debug.inner_text() != initial_text, "Viewport resize did not update the readout"
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        header = page.locator("header.topbar")
        header_box = header.bounding_box()
        nav_box = nav.bounding_box()
        assert header_box["y"] == 0, "The header did not stay at the top"
        assert header_box["y"] < nav_box["y"] and (
            nav_box["y"] + nav_box["height"] <= header_box["y"] + header_box["height"]
        ), "The tabs are not inside the header"
        links = [link.bounding_box() for link in nav.get_by_role("link").all()]
        assert len({box["y"] for box in links}) == 1, "The tabs wrap onto several rows"
        assert all(box["height"] >= 44 for box in links)
        last_row = page.locator(".rank-list li").last.bounding_box()
        assert last_row["y"] >= header_box["y"] + header_box["height"], "The last row is under the header"
        assert last_row["y"] + last_row["height"] <= page.evaluate("innerHeight")
        nav.get_by_role("link", name="Artists").tap()
        expect(page).to_have_url(f"{url}/file/artists")
        assert not errors, errors
        page.close()

        unsupported = browser.new_page()
        unsupported.add_init_script("""Object.defineProperty(window, 'visualViewport', {
            value: undefined,
        });""")
        unsupported.goto(f"{url}/file?vvdebug=1")
        debug = unsupported.locator(".viewport-debug")
        expect(debug).to_contain_text("visualViewport: unavailable")
        expect(debug).to_contain_text("100dvh:")
        expect(debug).to_contain_text("100svh:")
        expect(debug).to_contain_text("layout − visual bottom: —")

    print("Viewport readout: opt-in only, live metrics, tabs in the sticky header and unsupported API fallback")


if __name__ == "__main__":
    check_viewport_debug(
        (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173").rstrip("/")
    )
