# TrackBack Listening Insights

See your Spotify listening: what is playing now, your recent plays, and your top tracks and artists over the last 4 weeks, 6 months and year.

Live at **https://trackback.ysntrkc.dev**. Two ways in:

- **Upload your Spotify data** (open to everyone): drop the ZIP from Spotify's "Download your data" and your browser reads it. Nothing is uploaded, and no Spotify API call is made.
- **Log in with Spotify** (invite-only): Spotify's Personal tier allows the app 5 users.

## Features

- **File mode:** reads Spotify's extended streaming history (or account data) in a Web Worker, keeps only time, length, track, artist, album and link of each play, and holds it in memory until the tab closes. Views: a summary (time span, hours of music and podcasts, top 5s), year by year, and the top 50 tracks and artists for all time or any year. "Try it with made-up data" shows it without a file
- **Now playing:** the current track, checked every 30 seconds while the tab is visible, and your last 50 plays grouped by day
- **Top tracks and artists:** last 4 weeks, 6 months and year (Spotify calculates "year" from about 1 year of data); side by side on wide screens. A top-50 track list can be saved as a private playlist
- **Stays logged in** for up to 6 months, Spotify's limit for refresh tokens
- **Phone and desktop:** tabs in a second header row on phones, one-row top bar on wide screens, light and dark theme
- **Private by design:** no database, no analytics, no trackers. Besides TrackBack itself, your browser only talks to Spotify, which serves the cover art and profile pictures; fonts are self-hosted. The privacy policy and terms of use are in the app

## Project Structure

- `frontend/` - React application built with Vite
- `backend/` - FastAPI server handling Spotify API integration

## Prerequisites

- Node.js 18+ for frontend
- Python 3.12+ for backend
- Spotify Developer account and application credentials

## Getting Started

1. Clone the repository
2. Set up the backend:
   - Navigate to `backend/`
   - Copy `.env.example` to `.env` and fill in your Spotify credentials
   - Install dependencies: `pip install -r requirements.txt`
   - Start the server: `uvicorn main:app --reload`

3. Set up the frontend:
   - Navigate to `frontend/`
   - Copy `.env.example` to `.env`
   - Install dependencies: `npm install`
   - Start the development server: `npm run dev`

4. Visit `http://localhost:5173` to use the application

Backend tests: `pip install pytest "httpx<0.28"`, then `pytest` in `backend/`. Frontend tests: `npm test` in `frontend/`. The CI workflow (`.github/workflows/ci.yml`) runs both, plus the production build, on every pull request.

## Working with Spotify data

Spotify's Developer Terms (IV.4) forbid putting Spotify Content, including real listening data, into AI-assisted development tools. Use made-up data for tests, fixtures and debugging.

The app requests only the scopes it shows data for (`user-top-read`, `user-read-currently-playing`, `user-read-recently-played`, and `playlist-modify-private` for "Save as playlist") and stores nothing on the server. It shows Spotify's data as Spotify sends it: Spotify's Developer Policy (III.13) forbids new metrics or statistics made from it. See the in-app privacy policy (`/privacy`) and terms of use (`/terms`).

## Deployment

Production runs at https://trackback.ysntrkc.dev on a single Ubuntu server: nginx serves the built frontend and proxies `/api/` to the FastAPI backend (systemd service `spotify-backend`).

Every merge to `main` deploys itself, unless it only changes Markdown files, the license or the CI workflow: the Deploy workflow (`.github/workflows/deploy.yml`) connects over SSH with a key that the server allows to run only `git pull` and `scripts/deploy.sh`. To deploy again without a merge, run the workflow by hand from the Actions tab.

## Tech Stack

### Frontend
- React 18
- Vite
- React Router

### Backend
- FastAPI
- Python
- JWT Authentication
- Spotify Web API

## Contact

If you want to use this application or have any questions, feel free to contact me via email at **yasintarakci42@gmail.com**.

## License

The code is [MIT](LICENSE). Two kinds of files in this repository are not covered by it:

- **Spotify logos** (`frontend/public/spotify/`): Spotify's trademarks, from Spotify's design kit. They are here only to credit Spotify as the source of the data, as Spotify's design guidelines require. Spotify's terms, not the MIT license, govern their use.
- **Fonts** (`frontend/public/fonts/`): Barlow Condensed and Atkinson Hyperlegible Next, under the SIL Open Font License 1.1 (license texts next to the fonts).

TrackBack is not affiliated with, endorsed or sponsored by Spotify.
