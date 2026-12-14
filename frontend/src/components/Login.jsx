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
        <p className="login-lead">See what you have been playing on Spotify. There are two ways in.</p>
        <div className="door">
          <Link to="/file" className="btn btn-primary login-btn">Upload your Spotify data</Link>
          <p className="door-note">
            Everything you have played since you opened your account. Open to everyone, and the
            file stays on your device.
          </p>
        </div>
        <div className="door">
          <a href={`${BACKEND_URL}/login`} className="btn btn-secondary login-btn">
            Log in with Spotify
          </a>
          <p className="door-note">
            What is playing now and your top tracks and artists. Invite-only: Spotify limits this
            to 5 people.
          </p>
        </div>
        <p className="login-legal">
          By using TrackBack you agree to the <Link to="/terms">terms of use</Link>. The{' '}
          <Link to="/privacy">privacy policy</Link> explains what happens to your data.
        </p>
      </div>
    </div>
  </main>
);

export default Login;
