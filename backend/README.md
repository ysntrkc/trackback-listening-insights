# TrackBack Listening Insights Backend

This is a FastAPI application that allows users to view their Spotify statistics.

## Features

- Login with Spotify OAuth
- View user profile information
- Get top tracks for different time periods
- Get top artists for different time periods
- Signed JWT authentication (Bearer token)
- CORS support for frontend integration

## Setup

1. Create a Spotify Developer Application:
   - Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
   - Create a new application
   - Add `http://localhost:8000/callback` to Redirect URIs
   - Note down your Client ID and Client Secret

2. Set up environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in the following values (all are required; the server refuses to start without them):
   - `SPOTIFY_CLIENT_ID`: Your Spotify application client ID
   - `SPOTIFY_CLIENT_SECRET`: Your Spotify application client secret
   - `REDIRECT_URI`: Default is http://localhost:8000/callback
   - `SECRET_KEY`: A long random string used to sign JWTs (e.g. `python -c "import secrets; print(secrets.token_urlsafe(32))"`)
   - `FRONTEND_URL`: URL of your frontend (default: http://localhost:5173)

3. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

4. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

5. Run the application:
   ```bash
   uvicorn main:app --reload
   ```

## API Endpoints

### Authentication
- `GET /login` - Redirects to Spotify login
- `GET /callback` - Handles the OAuth callback: puts a 1-hour session token in the URL fragment and the refresh token in an httpOnly cookie (6 months)
- `POST /refresh` - Swaps the refresh cookie for a new session token (401 when Spotify ends the login)
- `POST /logout` - Deletes the refresh cookie

### User Data
- `GET /init` - Quick authentication check and basic profile info
- `GET /profile` - Display name, profile picture and Spotify link

### Listening
- `GET /now-playing` - The track playing now, or `null` when nothing (or a podcast) plays
- `GET /recently-played` - The last 50 plays with their time
- `GET /top-tracks` - Get user's top tracks
- `GET /top-artists` - Get user's top artists
- `POST /playlists?time_range=...` - Saves the top 50 tracks of that range as a new private playlist and returns its link

Parameters for Top Tracks/Artists:
- `time_range`: 
  - `short_term`: Last 4 weeks
  - `medium_term`: Last 6 months
  - `long_term`: About the last year (Spotify: "calculated from ~1 year of data")
- `limit`: Number of items (default: 50, max: 50)

Example: `/top-tracks?time_range=short_term&limit=10`

## Error Handling

The API uses standardized error responses:
```json
{
  "status": "error",
  "message": "Error description",
  "data": null
}
```

Common error scenarios:
- 401: Authentication token missing or invalid
- 403: Insufficient Spotify permissions
- 429: Spotify API rate limit exceeded

## Development

- The application uses FastAPI's automatic API documentation
- Access interactive API docs at `/docs` or `/redoc`
- CORS is configured to allow requests from the frontend URL
- Session JWTs are sent in the URL fragment and stored in the browser's localStorage; the refresh token stays in an httpOnly cookie scoped to the API path
- Tests: `pip install pytest "httpx<0.28"`, then `pytest`

## Troubleshooting

1. If authentication fails:
   - Verify your Spotify application credentials
   - Check if redirect URI matches exactly
   - On Spotify's Personal tier, make sure the user is added in the Spotify Dashboard (5 users at most)

2. For "Invalid token" errors:
   - Try logging in again
   - Check if SECRET_KEY is consistent

3. If CORS errors occur:
   - Verify FRONTEND_URL in .env matches your frontend URL exactly (no trailing slash)
