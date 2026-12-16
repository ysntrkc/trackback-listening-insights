import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import '../styles/Navigation.css';
import { useAuth } from '../context/AuthContext';
import { useFile } from '../context/FileContext';

const LINKS = [
  ['/now', 'Now'],
  ['/top-tracks', 'Top tracks'],
  ['/top-artists', 'Top artists'],
  ['/profile', 'Profile'],
];

const FILE_LINKS = [
  ['/file', 'Summary'],
  ['/file/years', 'Years'],
  ['/file/tracks', 'Tracks'],
  ['/file/artists', 'Artists'],
];

// file: the tabs of an uploaded file instead of the Spotify login's
const Navigation = ({ file = false }) => {
  const { userProfile, logout } = useAuth();
  const { forget } = useFile();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to={file ? '/file' : '/now'} className="brand">
          <img src="/logo.svg" alt="" width="32" height="32" />
          <span>TrackBack</span>
        </Link>

        {/* One nav: one row with the logo on wide screens, a second full-width row on phones */}
        <nav className="nav-links" aria-label="Main">
          {(file ? FILE_LINKS : LINKS).map(([to, label]) => (
            <NavLink key={to} to={to} end className="nav-link">{label}</NavLink>
          ))}
        </nav>

        {file ? (
          <div className="nav-user">
            <button onClick={forget} className="btn btn-logout">Close file</button>
          </div>
        ) : (
          <div className="nav-user">
            {userProfile?.profile_image && (
              <img src={userProfile.profile_image} alt="" className="user-avatar" />
            )}
            {userProfile && <span className="username">{userProfile.display_name}</span>}
            <button onClick={logout} className="btn btn-logout">Log out</button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navigation;
