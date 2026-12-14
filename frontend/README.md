# TrackBack Listening Insights Frontend

A React-based frontend for the TrackBack Listening Insights application, built with Vite.

## Features

- Now playing page with recent plays, refreshed while the tab is visible
- Top tracks and artists for three time ranges (side by side from 1024px)
- Responsive layout: bottom tab bar on phones, top bar on wide screens
- Light and dark theme from the system setting; self-hosted fonts
- Privacy policy and terms of use pages, readable before login

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment:
```bash
cp .env.example .env
```
Set `VITE_BACKEND_URL` to match your backend server URL (default: http://localhost:8000)

3. Start development server:
```bash
npm run dev
```

4. Build for production:
```bash
npm run build
```

## Project Structure

- `src/components/` - React components
- `src/context/` - React context providers
- `src/styles/` - CSS stylesheets
- `src/utils/` - Utility functions and API client
- `public/` - Static assets

## Components

- `App.jsx` - Main application component
- `Login.jsx` - Spotify login page
- `Profile.jsx` - User profile and the steps to disconnect TrackBack
- `NowPlaying.jsx` - Current track and recent plays
- `FileViews.jsx` - File mode's summary, year-by-year and top-list pages
- `FileMode.jsx` - Upload page for Spotify's data file; `src/file/` reads it in a Web Worker (`npm test` runs its tests) and `FileContext.jsx` holds the result in memory
- `TopList.jsx` - Top tracks or artists, one list or three ranges side by side
- `Legal.jsx` - Privacy policy and terms of use
- `SpotifyAttribution.jsx` - Spotify's official logo next to Spotify data
- `Navigation.jsx` - Top bar on wide screens, bottom tab bar on phones
- `Loading.jsx` - Loading spinner
- `AuthCallback.jsx` - Stores the login token returned by the backend
- `TimeRangeSelector.jsx` - Time range buttons shared by both top lists

## State Management

The application uses React Context for:
- Authentication state
- User profile data
- Session management

## API Integration

- `fetch`-based API client (`src/utils/api.js`) with 5-minute sessionStorage caching; `{ live: true }` skips it
- The session token is sent as an `Authorization: Bearer` header
- On a 401 the client renews the session once through the refresh cookie and retries; if Spotify ended the login, the user returns to the login page

## Development

1. Start the backend server first
2. Run the frontend in development mode
3. Access the app at http://localhost:5173

## Troubleshooting

1. If login fails:
   - Check if backend URL is correct in .env
   - Verify backend server is running
   - Clear browser cache/cookies

2. For API errors:
   - Check browser console for error messages
   - Verify authentication state
   - Ensure backend is accessible

3. For build issues:
   - Clear node_modules and reinstall
   - Update dependencies
   - Check for conflicting environment variables