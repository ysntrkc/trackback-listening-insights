import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import '../styles/Navigation.css';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  ['/now', 'Now'],
  ['/top-tracks', 'Top tracks'],
  ['/top-artists', 'Top artists'],
  ['/profile', 'Profile'],
];

const Navigation = () => {
  const { userProfile, logout } = useAuth();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/now" className="brand">
          <img src="/logo.svg" alt="" width="32" height="32" />
          <span>TrackBack</span>
        </Link>

        {/* One nav: a row in the top bar on wide screens, a bottom tab bar on phones */}
        <nav className="nav-links" aria-label="Main">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} className="nav-link">{label}</NavLink>
          ))}
        </nav>

        <div className="nav-user">
          {userProfile?.profile_image && (
            <img src={userProfile.profile_image} alt="" className="user-avatar" />
          )}
          {userProfile && <span className="username">{userProfile.display_name}</span>}
          <button onClick={logout} className="btn btn-logout">Log out</button>
        </div>
      </div>
    </header>
  );
};

export default Navigation;
