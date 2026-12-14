from fastapi import FastAPI, HTTPException, Depends, Request, Header, Query
from fastapi.responses import RedirectResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import requests
import base64
import os
import secrets
from dotenv import load_dotenv
import jwt
import time
from urllib.parse import urlencode, urlparse
from typing import Any, Dict, Literal, Optional
import logging

load_dotenv()

# nginx already logs requests and keeps them 14 days (see the privacy policy);
# uvicorn's access log would keep client IPs in the journal with no time limit
logging.getLogger("uvicorn.access").disabled = True

# Fail at startup: a missing value otherwise breaks login in confusing ways
# (e.g. redirects to "None/auth"), and an empty SECRET_KEY lets anyone sign tokens
REQUIRED_ENV = (
    "SPOTIFY_CLIENT_ID",
    "SPOTIFY_CLIENT_SECRET",
    "REDIRECT_URI",
    "SECRET_KEY",
    "FRONTEND_URL",
)
missing = [name for name in REQUIRED_ENV if not os.getenv(name)]
if missing:
    raise RuntimeError(f"Missing environment variables: {', '.join(missing)}")

app =FastAPI(title="TrackBack Listening Insights")

FRONTEND_URL = os.getenv("FRONTEND_URL")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Spotify API credentials
CLIENT_ID = os.getenv("SPOTIFY_CLIENT_ID")
CLIENT_SECRET = os.getenv("SPOTIFY_CLIENT_SECRET")
REDIRECT_URI = os.getenv("REDIRECT_URI")
SECRET_KEY = os.getenv("SECRET_KEY")

# Spotify API endpoints
AUTH_URL = "https://accounts.spotify.com/authorize"
TOKEN_URL = "https://accounts.spotify.com/api/token"
API_BASE_URL = "https://api.spotify.com/v1"
SPOTIFY_TIMEOUT = 10
STATE_COOKIE = "oauth_state"
REFRESH_COOKIE = "refresh"
# Spotify ends refresh tokens 6 months after the user authorized the app
REFRESH_LIFETIME = 182 * 24 * 3600
# The refresh cookie only goes to the API: the folder of the redirect URI (/api in production)
API_PATH = urlparse(REDIRECT_URI).path.rsplit("/", 1)[0] or "/"
SECURE_COOKIES = REDIRECT_URI.startswith("https")

# Only what the app shows: Personal-tier apps get no data for user-read-email/private
SCOPES = [
    "user-top-read",
    "user-read-currently-playing",
    "user-read-recently-played",
    "playlist-modify-private",
]

TimeRange = Literal["short_term", "medium_term", "long_term"]


def create_response(
    status: str = "success", message: str = "", data: Optional[Any] = None
) -> Dict[str, Any]:
    """Create a standardized API response"""
    return {"status": status, "message": message, "data": data}


def get_token_from_request(authorization: str = Header(None)):
    """Extract and validate the JWT token from request header"""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing authentication token")
    try:
        return jwt.decode(
            authorization.removeprefix("Bearer "), SECRET_KEY, algorithms=["HS256"]
        )
    except jwt.InvalidTokenError as e:
        raise HTTPException(
            status_code=401, detail=f"Invalid authentication token: {str(e)}"
        )


def spotify_get(token_data: Dict[str, Any], path: str, params: Optional[dict] = None):
    """GET a Spotify API endpoint with the user's access token"""
    headers = {"Authorization": f"Bearer {token_data['access_token']}"}
    try:
        r = requests.get(
            f"{API_BASE_URL}{path}",
            headers=headers,
            params=params,
            timeout=SPOTIFY_TIMEOUT,
        )
    except requests.RequestException:
        # Slow or unreachable Spotify is a gateway error, not an auth failure
        raise HTTPException(status_code=502, detail="Spotify API unreachable")
    # 204: nothing to report (e.g. nothing is playing)
    if r.status_code == 204:
        return None
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="Spotify API error")
    return r.json()


def spotify_post(token_data: Dict[str, Any], path: str, body: dict):
    """POST to a Spotify API endpoint with the user's access token"""
    headers = {"Authorization": f"Bearer {token_data['access_token']}"}
    try:
        r = requests.post(
            f"{API_BASE_URL}{path}", headers=headers, json=body, timeout=SPOTIFY_TIMEOUT
        )
    except requests.RequestException:
        raise HTTPException(status_code=502, detail="Spotify API unreachable")
    if r.status_code not in (200, 201):
        raise HTTPException(status_code=r.status_code, detail="Spotify API error")
    return r.json()


def first_image(images):
    return images[0]["url"] if images else None


def list_image(images, min_px=80):
    """Smallest image still sharp in a 40px row on a 2x screen (Spotify's first is 640px)"""
    fits = [i for i in images or [] if (i.get("width") or 0) >= min_px]
    return min(fits, key=lambda i: i["width"])["url"] if fits else first_image(images)


def spotify_token(data: dict):
    """POST to Spotify's token endpoint with the app's credentials"""
    auth_string = base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode()).decode()
    return requests.post(
        TOKEN_URL,
        headers={
            "Authorization": f"Basic {auth_string}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        data=data,
        timeout=SPOTIFY_TIMEOUT,
    )


def session_token(tokens: dict) -> str:
    """Short-lived session JWT the frontend sends as a Bearer token"""
    return jwt.encode(
        {
            "access_token": tokens["access_token"],
            "exp": time.time() + tokens["expires_in"],
        },
        SECRET_KEY,
        algorithm="HS256",
    )


def set_refresh_cookie(response, refresh_token: str, auth_time: float):
    # httponly: page scripts never see the refresh token; signed so it cannot be swapped
    value = jwt.encode({"rt": refresh_token, "auth_time": auth_time}, SECRET_KEY, algorithm="HS256")
    response.set_cookie(
        REFRESH_COOKIE,
        value,
        max_age=max(0, int(auth_time + REFRESH_LIFETIME - time.time())),
        path=API_PATH,
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="lax",
    )


def clear_refresh_cookie(response):
    response.delete_cookie(
        REFRESH_COOKIE, path=API_PATH, httponly=True, secure=SECURE_COOKIES, samesite="lax"
    )


def frontend_redirect(**params):
    return RedirectResponse(
        url=f"{FRONTEND_URL}/auth?{urlencode(params)}", status_code=303
    )


@app.get("/")
def root():
    return create_response(message="Welcome to TrackBack Listening Insights API")


@app.get("/init")
def init(token_data=Depends(get_token_from_request)):
    """Check if user is logged in and return minimal profile information"""
    # Spotify errors keep their own status: only a 401 means the login is gone
    user_data = spotify_get(token_data, "/me")
    profile_data = {
        "display_name": user_data.get("display_name"),
        "profile_image": first_image(user_data.get("images")),
    }
    return create_response(message="User is authenticated", data=profile_data)


@app.get("/login")
def login():
    """Redirect user to Spotify authorization page"""
    state = secrets.token_urlsafe(16)
    params = {
        "client_id": CLIENT_ID,
        "response_type": "code",
        "redirect_uri": REDIRECT_URI,
        "scope": " ".join(SCOPES),
        "state": state,
    }

    response = RedirectResponse(url=f"{AUTH_URL}?{urlencode(params)}")
    # The state cookie ties the callback to this browser (prevents login CSRF)
    response.set_cookie(
        STATE_COOKIE,
        state,
        max_age=600,
        httponly=True,
        secure=REDIRECT_URI.startswith("https"),
        samesite="lax",
    )
    return response


@app.get("/callback")
def callback(
    request: Request, code: str = None, state: str = None, error: str = None
):
    """Handle callback from Spotify auth"""
    if error:
        return frontend_redirect(error=error)

    expected_state = request.cookies.get(STATE_COOKIE)
    if not state or not expected_state or not secrets.compare_digest(
        state, expected_state
    ):
        return frontend_redirect(error="state_mismatch")

    if not code:
        return frontend_redirect(error="no_code")

    try:
        r = spotify_token(
            {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": REDIRECT_URI,
            }
        )

        if r.status_code != 200:
            return frontend_redirect(error="spotify_api_error")

        tokens = r.json()

        # Token goes in the URL fragment, which browsers never send to servers or logs
        response = RedirectResponse(
            url=f"{FRONTEND_URL}/auth#token={session_token(tokens)}", status_code=303
        )
        if tokens.get("refresh_token"):
            set_refresh_cookie(response, tokens["refresh_token"], time.time())
    except Exception:
        response = frontend_redirect(error="server_error")
    response.delete_cookie(STATE_COOKIE)
    return response


@app.post("/refresh")
def refresh(request: Request):
    """Swap the refresh cookie for a new session token"""
    try:
        saved = jwt.decode(
            request.cookies.get(REFRESH_COOKIE, ""), SECRET_KEY, algorithms=["HS256"]
        )
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Login expired")

    try:
        r = spotify_token({"grant_type": "refresh_token", "refresh_token": saved["rt"]})
    except requests.RequestException:
        raise HTTPException(status_code=502, detail="Spotify API unreachable")

    # invalid_grant: access removed by the user, or 6 months since login
    if r.status_code in (400, 401):
        response = JSONResponse(
            status_code=401, content=create_response(status="error", message="Login expired")
        )
        clear_refresh_cookie(response)
        return response
    if r.status_code != 200:
        raise HTTPException(status_code=502, detail="Spotify token refresh failed")

    tokens = r.json()
    response = JSONResponse(
        create_response(message="Session renewed", data={"token": session_token(tokens)})
    )
    # Spotify may send a new refresh token; the 6-month clock still runs from the first login
    set_refresh_cookie(response, tokens.get("refresh_token", saved["rt"]), saved["auth_time"])
    return response


@app.post("/logout")
def logout():
    """Delete the refresh cookie so the browser cannot renew the session"""
    response = JSONResponse(create_response(message="Logged out"))
    clear_refresh_cookie(response)
    return response


@app.get("/profile")
def get_profile(token_data=Depends(get_token_from_request)):
    """Get user's Spotify profile"""
    user_data = spotify_get(token_data, "/me")

    profile_data = {
        "display_name": user_data.get("display_name"),
        "profile_image": first_image(user_data.get("images")),
        "spotify_url": user_data.get("external_urls", {}).get("spotify"),
    }

    return create_response(message="Profile retrieved successfully", data=profile_data)


def track_row(track: Dict[str, Any]) -> Dict[str, Any]:
    # Local files play as tracks too, but have no Spotify link or cover
    return {
        "name": track["name"],
        "artist": ", ".join(artist["name"] for artist in track.get("artists") or []),
        "image": list_image((track.get("album") or {}).get("images")),
        "spotify_url": (track.get("external_urls") or {}).get("spotify"),
    }


@app.get("/now-playing")
def now_playing(token_data=Depends(get_token_from_request)):
    """The track playing now, or null when nothing (or a podcast) is playing"""
    playing = spotify_get(token_data, "/me/player/currently-playing")
    track = (playing or {}).get("item")
    if not track or track.get("type") != "track":
        return create_response(message="Nothing playing", data=None)
    return create_response(
        message="Now playing",
        data={**track_row(track), "is_playing": playing.get("is_playing", False)},
    )


@app.get("/recently-played")
def recently_played(token_data=Depends(get_token_from_request)):
    """The last 50 played tracks, newest first"""
    response = spotify_get(token_data, "/me/player/recently-played", {"limit": 50})
    plays = [
        {**track_row(item["track"]), "played_at": item["played_at"]}
        for item in response["items"]
    ]
    return create_response(message="Recently played", data={"plays": plays})


@app.get("/top-tracks")
def get_top_tracks(
    time_range: TimeRange = "medium_term",
    limit: int = Query(50, ge=1, le=50),
    token_data=Depends(get_token_from_request),
):
    """Get user's top tracks"""
    response = spotify_get(
        token_data, "/me/top/tracks", {"time_range": time_range, "limit": limit}
    )

    tracks = [track_row(item) for item in response["items"]]

    return create_response(
        message="Top tracks retrieved successfully",
        data={"tracks": tracks},
    )


RANGE_NAMES = {
    "short_term": "last 4 weeks",
    "medium_term": "last 6 months",
    "long_term": "last year",
}


@app.post("/playlists")
def save_playlist(
    time_range: TimeRange = "medium_term",
    token_data=Depends(get_token_from_request),
):
    """Save the user's top 50 tracks for a time range as a new private playlist"""
    top = spotify_get(token_data, "/me/top/tracks", {"time_range": time_range, "limit": 50})
    uris = [t["uri"] for t in top["items"] if t.get("uri") and not t.get("is_local")]
    if not uris:
        raise HTTPException(status_code=400, detail="There are no top tracks to save yet")
    month = time.strftime("%b %Y", time.gmtime())
    playlist = spotify_post(
        token_data,
        "/me/playlists",
        {
            "name": f"My top tracks, {RANGE_NAMES[time_range]} ({month})",
            "description": "Saved with TrackBack from your Spotify top tracks.",
            "public": False,
        },
    )
    try:
        spotify_post(token_data, f"/playlists/{playlist['id']}/items", {"uris": uris})
    except HTTPException:
        # Never 401 from here: the client would renew, send again and make a second playlist
        raise HTTPException(
            status_code=502,
            detail="Spotify created the playlist but did not add its tracks. "
            "Delete the empty playlist in Spotify and try again.",
        )
    return create_response(
        message="Playlist saved", data={"url": playlist["external_urls"]["spotify"]}
    )


@app.get("/top-artists")
def get_top_artists(
    time_range: TimeRange = "medium_term",
    limit: int = Query(50, ge=1, le=50),
    token_data=Depends(get_token_from_request),
):
    """Get user's top artists"""
    response = spotify_get(
        token_data, "/me/top/artists", {"time_range": time_range, "limit": limit}
    )

    artists = []
    for item in response["items"]:
        artist = {
            "name": item["name"],
            "image": list_image(item["images"]),
            "spotify_url": item["external_urls"]["spotify"],
        }
        artists.append(artist)

    return create_response(
        message="Top artists retrieved successfully",
        data={"artists": artists},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content=create_response(status="error", message=str(exc.detail), data=None),
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
