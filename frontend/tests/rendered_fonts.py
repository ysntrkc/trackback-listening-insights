# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright==1.66.0"]
# ///
"""Smoke test for the glyphs rendered by the running frontend, without a backend."""

import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

TITLE = "\u0130zmir I\u0307stasyonu"
ARTIST = "Çağrı I\u0307şık ve İpek"
PROFILE = "I\u0307pek İleri"
TRACK = {"name": TITLE, "artist": ARTIST}
RESPONSES = {
    "/init": {},
    "/top-tracks": {"tracks": [TRACK]},
    "/top-artists": {"artists": [{"name": ARTIST}]},
    "/now-playing": {**TRACK, "is_playing": True},
    "/recently-played": {"plays": [{**TRACK, "played_at": "2026-01-01T12:00:00Z"}]},
    "/profile": {"display_name": PROFILE},
}
SURFACES = {
    "/top-tracks": (
        (".rank-title", TITLE, "Atkinson Hyperlegible"),
        (".rank-sub", ARTIST, "Atkinson Hyperlegible"),
    ),
    "/top-artists": ((".rank-title", ARTIST, "Atkinson Hyperlegible"),),
    "/now": (
        (".now-title", TITLE, "Barlow Condensed"),
        (".now-artist", ARTIST, "Atkinson Hyperlegible"),
        (".rank-title", TITLE, "Atkinson Hyperlegible"),
    ),
    "/profile": ((".profile-header h1", PROFILE, "Barlow Condensed"),),
}


def check_fonts(url):
    origin = urlsplit(url).netloc

    def handle_request(route):
        request_url = urlsplit(route.request.url)
        if route.request.resource_type == "fetch":
            data = RESPONSES.get(request_url.path.removeprefix("/api"))
            if data is not None:
                return route.fulfill(json={"status": "success", "data": data})
            return route.abort()
        if request_url.netloc == origin:
            return route.continue_()
        return route.abort()

    failures = []
    with sync_playwright() as p, p.chromium.launch() as browser:
        page = browser.new_page(**p.devices["Pixel 7"])
        page.add_init_script("localStorage.setItem('auth_token', 'test-session')")
        page.route("**/*", handle_request)
        session = page.context.new_cdp_session(page)
        session.send("DOM.enable")
        session.send("CSS.enable")

        def check(selector, text, family):
            # Exact source text is preserved, including any combining marks.
            rendered = page.locator(selector)
            rendered.wait_for()
            assert rendered.text_content() == text, selector
            page.evaluate(
                "async () => { void document.body.offsetWidth; await document.fonts.ready; }"
            )
            root = session.send("DOM.getDocument")["root"]["nodeId"]
            node = session.send(
                "DOM.querySelector", {"nodeId": root, "selector": selector}
            )
            fonts = session.send("CSS.getPlatformFontsForNode", node)["fonts"]
            used = ", ".join(font["postScriptName"] for font in fonts)
            label = f"{urlsplit(page.url).path} {selector}"
            print(f"{label}: {used}")
            if not fonts or any(
                not font["isCustomFont"] or not font["familyName"].startswith(family)
                for font in fonts
            ):
                failures.append(f"{label}: expected only {family}, got {used}")

        for path, selectors in SURFACES.items():
            response = page.goto(url + path)
            assert response and response.ok, f"Could not open {url}{path}"
            for selector, text, family in selectors:
                check(selector, text, family)

        # A lone combining sequence can shape differently than one inside a longer run.
        for token, family, weights in (
            ("body", "Atkinson Hyperlegible", (400, 700)),
            ("cond", "Barlow Condensed", (600, 700)),
        ):
            for weight in weights:
                for form, text in (("nfc", "\u0130"), ("nfd", "I\u0307")):
                    probe = f"probe-{token}-{weight}-{form}"
                    page.evaluate(
                        """([id, token, weight, text]) => {
                            const element = document.createElement('div');
                            element.id = id;
                            element.style.fontFamily = `var(--${token})`;
                            element.style.fontWeight = weight;
                            element.textContent = text;
                            document.body.append(element);
                        }""",
                        [probe, token, weight, text],
                    )
                    check(f"#{probe}", text, family)
    assert not failures, "\n".join(failures)


if __name__ == "__main__":
    check_fonts(
        (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173").rstrip("/")
    )
