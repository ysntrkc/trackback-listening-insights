import React from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Login from './components/Login';
import Profile from './components/Profile';
import TopTracks from './components/TopTracks';
import TopArtists from './components/TopArtists';
import Navigation from './components/Navigation';
import Loading from './components/Loading';
import AuthCallback from './components/AuthCallback';
import { Privacy, Terms } from './components/Legal';
import { useAuth } from './context/AuthContext';

function App() {
  const { isLoggedIn, loading } = useAuth();
  const location = useLocation();

  // Auth route detection
  const isAuthRoute = location.pathname === '/auth';
  const showNav = isLoggedIn && !isAuthRoute;

  if (loading && !isAuthRoute) {
    return <Loading />;
  }

  return (
    <div className={`app${showNav ? ' has-tabs' : ''}`}>
      {showNav && <Navigation />}
      <div className="container">
        <Routes>
          {/* Auth callback route - highest priority and always accessible */}
          <Route path="/auth" element={<AuthCallback />} />
          {/* Legal pages must be readable before login */}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />

          {/* Regular app routes */}
          {isLoggedIn ? (
            <>
              <Route path="/top-tracks" element={<TopTracks />} />
              <Route path="/top-artists" element={<TopArtists />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/top-tracks" replace />} />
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
    </div>
  );
}

export default App;
