import React from 'react';
import { useTopItems } from '../utils/useTopItems';
import Loading from './Loading';
import TimeRangeSelector from './TimeRangeSelector';
import SpotifyAttribution from './SpotifyAttribution';
import '../styles/TopItems.css';

const TopArtists = () => {
  const { items: artists, loading, error, timeRange, setTimeRange } = useTopItems('/top-artists', 'artists');

  return (
    <div className="top-items-container">
      <div className="page-head">
        <h1 className="page-title">Your top artists</h1>
        <SpotifyAttribution />
      </div>
      
      <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
      
      {error ? (
        <div className="error-message">{error}</div>
      ) : loading ? (
        <Loading />
      ) : (
        <div className="artists-grid">
          {artists.map((artist, index) => (
            <a 
              key={index} 
              href={artist.spotify_url}
              target="_blank"
              rel="noopener noreferrer"
              className="artist-card"
            >
              {artist.image && (
                <img src={artist.image} alt={artist.name} className="artist-image" />
              )}
              <div className="artist-info">
                <span className="artist-rank">{index + 1}</span>
                <h3 className="artist-name">{artist.name}</h3>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

export default TopArtists;
