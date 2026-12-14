import React from 'react';
import { useTopItems } from '../utils/useTopItems';
import Loading from './Loading';
import TimeRangeSelector from './TimeRangeSelector';
import SpotifyAttribution from './SpotifyAttribution';
import '../styles/TopItems.css';

const TopTracks = () => {
  const { items: tracks, loading, error, timeRange, setTimeRange } = useTopItems('/top-tracks', 'tracks');

  return (
    <div className="top-items-container">
      <div className="page-head">
        <h1 className="page-title">Your top tracks</h1>
        <SpotifyAttribution />
      </div>
      
      <TimeRangeSelector value={timeRange} onChange={setTimeRange} />

      {error ? (
        <div className="error-message">{error}</div>
      ) : loading ? (
        <Loading />
      ) : (
        <div className="tracks-table-container">
          <table className="tracks-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Cover</th>
                <th>Track</th>
                <th>Artist</th>
                <th>Album</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((track, index) => (
                <tr key={index}>
                  <td>{index + 1}</td>
                  <td>
                    {track.image && (
                      <img src={track.image} alt={track.name} className="track-image" />
                    )}
                  </td>
                  <td>
                    <a 
                      href={track.spotify_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="spotify-link"
                    >
                      {track.name}
                    </a>
                  </td>
                  <td>
                    <a 
                      href={track.artist_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="spotify-link"
                    >
                      {track.artist}
                    </a>
                  </td>
                  <td>{track.album}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default TopTracks;
