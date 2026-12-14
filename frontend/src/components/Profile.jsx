import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';
import Loading from './Loading';
import SpotifyAttribution from './SpotifyAttribution';
import { useAuth } from '../context/AuthContext';
import '../styles/Profile.css';

const Profile = () => {
  const { logout } = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        setLoading(true);
        const response = await api.get('/profile');
        setProfileData(response.data);
      } catch (err) {
        setError('Failed to load profile data');
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, []);

  if (loading) {
    return <Loading />;
  }

  if (error) {
    return (
      <div className="profile-container">
        <div className="error-message">{error}</div>
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="profile-container">
        <div className="error-message">Profile data not available</div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-card">
        <div className="profile-header">
          {profileData.profile_image && (
            <img 
              src={profileData.profile_image}
              alt=""
              className="profile-image"
            />
          )}
          <h1>{profileData.display_name || 'Spotify User'}</h1>
        </div>
        
        <div className="profile-details">
          {profileData.spotify_url && (
            <div className="detail-item">
              <span className="detail-label">Spotify profile</span>
              <a 
                href={profileData.spotify_url}
                target="_blank"
                rel="noopener noreferrer"
                className="profile-link"
              >
                Open in Spotify
              </a>
            </div>
          )}
        </div>
        <div className="profile-attribution"><SpotifyAttribution /></div>
      </div>

      <section className="disconnect">
        <h2>Disconnect TrackBack</h2>
        <ol>
          <li>Log out. This deletes your session from this browser.</li>
          <li>
            Open{' '}
            <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">
              spotify.com/account/apps
            </a>
            , find TrackBack and select <strong>Remove access</strong>.
          </li>
        </ol>
        <p>TrackBack stores none of your Spotify data, so nothing is left behind.</p>
        <button onClick={logout} className="btn btn-logout">Log out</button>
      </section>
    </div>
  );
};

export default Profile;
