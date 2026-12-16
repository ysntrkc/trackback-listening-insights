import React from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Login from './components/Login';
import Profile from './components/Profile';
import TopList from './components/TopList';
import NowPlaying from './components/NowPlaying';
import FileMode from './components/FileMode';
import Navigation from './components/Navigation';
import Loading from './components/Loading';
import AuthCallback from './components/AuthCallback';
import { Privacy, Terms } from './components/Legal';
import { useAuth } from './context/AuthContext';
import { useFile } from './context/FileContext';
import { FileTop, Years } from './components/FileViews';
import { isPublicPath } from './utils/api';

// Keep the opt-in for this page load, even after following an in-app link.
const ViewportDebug = new URLSearchParams(window.location.search).get('vvdebug') === '1'
  ? React.lazy(() => import('./components/ViewportDebug'))
  : null;

function App() {
  const { isLoggedIn, loading } = useAuth();
  const location = useLocation();

  // Auth route detection
  const isAuthRoute = location.pathname === '/auth';
  // A loaded file gets its own tabs on the /file pages, with or without a Spotify login
  const fileNav = Boolean(useFile().history) && location.pathname.startsWith('/file');
  const showNav = fileNav || (isLoggedIn && !isAuthRoute);

  // Public pages do not wait for the login check
  if (loading && !isAuthRoute && !isPublicPath(location.pathname)) {
    return <Loading />;
  }

  return (
    <div className={`app${showNav ? ' has-tabs' : ''}`}>
      {showNav && <Navigation file={fileNav} />}
      <div className="container">
        <Routes>
          {/* Auth callback route - highest priority and always accessible */}
          <Route path="/auth" element={<AuthCallback />} />
          {/* Legal pages must be readable before login */}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          {/* File mode needs no login: the file never leaves the browser */}
          <Route path="/file" element={<FileMode />} />
          <Route path="/file/years" element={<Years />} />
          <Route path="/file/tracks" element={<FileTop kind="tracks" />} />
          <Route path="/file/artists" element={<FileTop kind="artists" />} />

          {/* Regular app routes */}
          {isLoggedIn ? (
            <>
              <Route path="/now" element={<NowPlaying />} />
              <Route path="/top-tracks" element={<TopList kind="tracks" />} />
              <Route path="/top-artists" element={<TopList kind="artists" />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/now" replace />} />
            </>
          ) : (
            <Route path="*" element={<Login />} />
          )}
        </Routes>
      </div>
      <footer className="site-footer">
        <Link to="/">TrackBack</Link>
        <Link to="/privacy">Privacy policy</Link>
        <Link to="/terms">Terms of use</Link>
        <a href="https://github.com/ysntrkc/trackback-listening-insights" target="_blank" rel="noopener noreferrer">
          Source code on GitHub
        </a>
      </footer>
      {ViewportDebug && (
        <React.Suspense fallback={null}>
          <ViewportDebug showNav={showNav} />
        </React.Suspense>
      )}
    </div>
  );
}

export default App;
