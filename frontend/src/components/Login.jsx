import React from 'react';
import { Link } from 'react-router-dom';
import { BACKEND_URL } from '../utils/api';
import '../styles/Login.css';

const Login = () => (
  <main className="login">
    <div className="login-card">
      <div className="login-spine">TrackBack</div>
      <div className="login-body">
        <h1>Your listening, track by track</h1>
        <p className="login-lead">
          See what you are playing now, what you played recently, and your top tracks and artists
          over the last 4 weeks, 6 months and year.
        </p>
        <a href={`${BACKEND_URL}/login`} className="btn btn-primary login-btn">
          Log in with Spotify
        </a>
        <p className="login-legal">
          By logging in you agree to the <Link to="/terms">terms of use</Link>. The{' '}
          <Link to="/privacy">privacy policy</Link> explains what happens to your data.
        </p>
        <p className="login-note">
          Spotify login is invite-only for now: Spotify limits this app to 5 people.
        </p>
      </div>
    </div>
  </main>
);

export default Login;
