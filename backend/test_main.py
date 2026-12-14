# Run: pip install pytest "httpx<0.28" && pytest
import os

os.environ.setdefault("SPOTIFY_CLIENT_ID", "test-client-id")
os.environ.setdefault("SPOTIFY_CLIENT_SECRET", "test-client-secret")
os.environ.setdefault("SECRET_KEY", "test-secret-key-that-is-32-bytes-long")
os.environ.setdefault("REDIRECT_URI", "http://localhost:8000/callback")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")

from unittest import mock
from urllib.parse import parse_qs, urlparse

import jwt
import requests
from fastapi.testclient import TestClient

import main

client = TestClient(main.app)
client.follow_redirects = False


def test_login_sets_state_cookie_matching_url():
    r = client.get("/login")
    state = parse_qs(urlparse(r.headers["location"]).query)["state"][0]
    assert r.cookies[main.STATE_COOKIE] == state


def test_callback_rejects_missing_or_wrong_state():
    client.cookies.clear()
    r = client.get("/callback", params={"code": "c", "state": "x"})
    assert "error=state_mismatch" in r.headers["location"]

    client.cookies.set(main.STATE_COOKIE, "right")
    r = client.get("/callback", params={"code": "c", "state": "wrong"})
    assert "error=state_mismatch" in r.headers["location"]


def test_protected_route_rejects_bad_tokens():
    assert client.get("/profile").status_code == 401
    forged = jwt.encode({"access_token": "a"}, "wrong-key-that-is-32-bytes-long!!", algorithm="HS256")
    r = client.get("/profile", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401


def test_invalid_time_range_is_rejected():
    token = jwt.encode({"access_token": "a"}, main.SECRET_KEY, algorithm="HS256")
    r = client.get(
        "/top-tracks",
        params={"time_range": "forever"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert r.status_code == 422


def test_spotify_failures_keep_their_status():
    token = jwt.encode({"access_token": "a"}, main.SECRET_KEY, algorithm="HS256")
    headers = {"Authorization": f"Bearer {token}"}

    # A Spotify rate limit must not look like a lost login (401) to the frontend
    with mock.patch.object(main.requests, "get", return_value=mock.Mock(status_code=429)):
        assert client.get("/init", headers=headers).status_code == 429

    with mock.patch.object(main.requests, "get", side_effect=requests.Timeout()):
        assert client.get("/init", headers=headers).status_code == 502
        assert client.get("/top-tracks", headers=headers).status_code == 502


def test_callback_success_puts_signed_token_in_fragment():
    client.cookies.set(main.STATE_COOKIE, "s")
    tokens = {"access_token": "spotify-token", "expires_in": 3600}
    with mock.patch.object(
        main.requests, "post", return_value=mock.Mock(status_code=200, json=lambda: tokens)
    ):
        r = client.get("/callback", params={"code": "c", "state": "s"})

    location = r.headers["location"]
    assert location.startswith(f"{main.FRONTEND_URL}/auth#token=")
    payload = jwt.decode(location.split("#token=")[1], main.SECRET_KEY, algorithms=["HS256"])
    assert payload["access_token"] == "spotify-token"


def test_list_image_picks_smallest_sharp_image():
    imgs = [{"url": "big", "width": 640}, {"url": "mid", "width": 300}, {"url": "small", "width": 64}]
    assert main.list_image(imgs) == "mid"
    assert main.list_image([{"url": "only", "width": 64}]) == "only"
    assert main.list_image([{"url": "nowidth", "width": None}]) == "nowidth"
    assert main.list_image([]) is None


def spotify_post(status, body=None):
    return mock.patch.object(
        main.requests, "post", return_value=mock.Mock(status_code=status, json=lambda: body or {})
    )


def refresh_cookie_header(r):
    return next(h for h in r.headers.get_list("set-cookie") if h.startswith(main.REFRESH_COOKIE + "="))


def test_callback_sets_httponly_refresh_cookie():
    client.cookies.clear()
    client.cookies.set(main.STATE_COOKIE, "s")
    tokens = {"access_token": "a", "expires_in": 3600, "refresh_token": "rt-1"}
    with spotify_post(200, tokens):
        r = client.get("/callback", params={"code": "c", "state": "s"})
    header = refresh_cookie_header(r)
    assert "HttpOnly" in header and "SameSite=lax" in header
    saved = jwt.decode(r.cookies[main.REFRESH_COOKIE], main.SECRET_KEY, algorithms=["HS256"])
    assert saved["rt"] == "rt-1"


def test_refresh_without_cookie_is_401():
    client.cookies.clear()
    assert client.post("/refresh").status_code == 401
    client.cookies.set(main.REFRESH_COOKIE, "not-a-jwt")
    assert client.post("/refresh").status_code == 401


def test_refresh_renews_session_and_keeps_login_time():
    client.cookies.clear()
    login_time = main.time.time() - 1000
    client.cookies.set(
        main.REFRESH_COOKIE,
        jwt.encode({"rt": "rt-1", "auth_time": login_time}, main.SECRET_KEY, algorithm="HS256"),
    )
    with spotify_post(200, {"access_token": "new", "expires_in": 3600, "refresh_token": "rt-2"}) as post:
        r = client.post("/refresh")
    assert r.status_code == 200
    assert post.call_args.kwargs["data"] == {"grant_type": "refresh_token", "refresh_token": "rt-1"}
    session = jwt.decode(r.json()["data"]["token"], main.SECRET_KEY, algorithms=["HS256"])
    assert session["access_token"] == "new"
    saved = jwt.decode(r.cookies[main.REFRESH_COOKIE], main.SECRET_KEY, algorithms=["HS256"])
    assert saved == {"rt": "rt-2", "auth_time": login_time}


def test_refresh_invalid_grant_clears_cookie():
    client.cookies.clear()
    client.cookies.set(
        main.REFRESH_COOKIE,
        jwt.encode({"rt": "old", "auth_time": 0}, main.SECRET_KEY, algorithm="HS256"),
    )
    with spotify_post(400, {"error": "invalid_grant"}):
        r = client.post("/refresh")
    assert r.status_code == 401
    assert "Max-Age=0" in refresh_cookie_header(r)


def test_refresh_spotify_down_is_502_not_logout():
    client.cookies.clear()
    client.cookies.set(
        main.REFRESH_COOKIE,
        jwt.encode({"rt": "rt", "auth_time": main.time.time()}, main.SECRET_KEY, algorithm="HS256"),
    )
    with mock.patch.object(main.requests, "post", side_effect=requests.Timeout()):
        assert client.post("/refresh").status_code == 502


def test_logout_clears_refresh_cookie():
    r = client.post("/logout")
    assert r.status_code == 200
    assert "Max-Age=0" in refresh_cookie_header(r)


def spotify_get_returns(status, body=None):
    return mock.patch.object(
        main.requests, "get", return_value=mock.Mock(status_code=status, json=lambda: body)
    )


def auth_headers():
    return {"Authorization": "Bearer " + jwt.encode({"access_token": "a"}, main.SECRET_KEY, algorithm="HS256")}


TRACK = {
    "type": "track",
    "name": "Song",
    "artists": [{"name": "A"}, {"name": "B"}],
    "album": {"images": [{"url": "img", "width": 300}]},
    "external_urls": {"spotify": "https://open.spotify.com/track/x"},
}


def test_now_playing_nothing_playing_is_null():
    with spotify_get_returns(204):
        r = client.get("/now-playing", headers=auth_headers())
    assert r.status_code == 200 and r.json()["data"] is None


def test_now_playing_podcast_is_null_and_track_is_mapped():
    with spotify_get_returns(200, {"is_playing": True, "item": {"type": "episode"}}):
        assert client.get("/now-playing", headers=auth_headers()).json()["data"] is None
    with spotify_get_returns(200, {"is_playing": True, "item": TRACK}):
        data = client.get("/now-playing", headers=auth_headers()).json()["data"]
    assert data == {"name": "Song", "artist": "A, B", "image": "img",
                    "spotify_url": "https://open.spotify.com/track/x", "is_playing": True}


def test_recently_played_keeps_play_time():
    body = {"items": [{"track": TRACK, "played_at": "2026-12-14T10:00:00.000Z"}]}
    with spotify_get_returns(200, body):
        plays = client.get("/recently-played", headers=auth_headers()).json()["data"]["plays"]
    assert plays[0]["played_at"] == "2026-12-14T10:00:00.000Z" and plays[0]["artist"] == "A, B"


def test_missing_scope_keeps_403():
    # Sessions from before a scope was added get 403: the frontend asks to log in again
    with spotify_get_returns(403):
        assert client.get("/recently-played", headers=auth_headers()).status_code == 403


def test_now_playing_local_file_has_no_link():
    local = {"type": "track", "is_local": True, "name": "demo.mp3", "artists": [{"name": "Me"}],
             "album": {"images": []}, "external_urls": {}}
    with spotify_get_returns(200, {"is_playing": True, "item": local}):
        r = client.get("/now-playing", headers=auth_headers())
    assert r.status_code == 200
    assert r.json()["data"]["spotify_url"] is None and r.json()["data"]["image"] is None


def test_save_playlist_creates_private_playlist_with_top_tracks():
    top = {"items": [{**TRACK, "uri": "spotify:track:1"}, {**TRACK, "uri": "spotify:track:2", "is_local": False},
                     {**TRACK, "uri": "spotify:local:x", "is_local": True}]}
    created = mock.Mock(status_code=201, json=lambda: {"id": "p1", "external_urls": {"spotify": "https://open.spotify.com/playlist/p1"}})
    added = mock.Mock(status_code=201, json=lambda: {"snapshot_id": "s"})
    with spotify_get_returns(200, top), mock.patch.object(main.requests, "post", side_effect=[created, added]) as post:
        r = client.post("/playlists?time_range=short_term", headers=auth_headers())
    assert r.status_code == 200 and r.json()["data"]["url"].endswith("/playlist/p1")
    create_call, add_call = post.call_args_list
    assert create_call.args[0].endswith("/me/playlists")
    assert create_call.kwargs["json"]["public"] is False
    assert "last 4 weeks" in create_call.kwargs["json"]["name"]
    assert add_call.args[0].endswith("/playlists/p1/items")
    assert add_call.kwargs["json"] == {"uris": ["spotify:track:1", "spotify:track:2"]}


def test_save_playlist_keeps_spotify_403():
    # Logins from before the playlist scope, or Spotify refusing writes for this app
    top = {"items": [{**TRACK, "uri": "spotify:track:1"}]}
    with spotify_get_returns(200, top), mock.patch.object(main.requests, "post", return_value=mock.Mock(status_code=403)):
        assert client.post("/playlists", headers=auth_headers()).status_code == 403


def test_save_playlist_never_401_after_creating_it():
    # A 401 would make the client renew and repeat the request: a second, empty playlist
    top = {"items": [{**TRACK, "uri": "spotify:track:1"}]}
    created = mock.Mock(status_code=201, json=lambda: {"id": "p1", "external_urls": {"spotify": "u"}})
    with spotify_get_returns(200, top), mock.patch.object(main.requests, "post", side_effect=[created, mock.Mock(status_code=401)]):
        r = client.post("/playlists", headers=auth_headers())
    assert r.status_code == 502 and "empty playlist" in r.json()["message"]
