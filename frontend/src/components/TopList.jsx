import React, { useState, useSyncExternalStore } from 'react';
import { useTopItems } from '../utils/useTopItems';
import { api, BACKEND_URL } from '../utils/api';
import Loading from './Loading';
import TimeRangeSelector, { RANGES } from './TimeRangeSelector';
import SpotifyAttribution from './SpotifyAttribution';
import '../styles/TopList.css';

const KINDS = {
  tracks: { endpoint: '/top-tracks', title: 'Your top tracks' },
  artists: { endpoint: '/top-artists', title: 'Your top artists' },
};

// Three ranges side by side only where they fit; phones load one list at a time
const WIDE = '(min-width: 1024px)';
const subscribe = (cb) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches);

// Saves a top-50 track list as a private playlist in the user's Spotify library
const SavePlaylist = ({ range }) => {
  const [state, setState] = useState({ saving: false, url: null, error: null });
  const save = () => {
    setState({ saving: true, url: null, error: null });
    api.post('/playlists', { time_range: range })
      .then((r) => setState({ saving: false, url: r.data.url, error: null }))
      .catch((error) => setState({ saving: false, url: null, error }));
  };

  if (state.url) {
    return (
      <p className="playlist-done" role="status">
        Saved as a private playlist.{' '}
        <a href={state.url} target="_blank" rel="noopener noreferrer">Open it in Spotify</a>
      </p>
    );
  }
  return (
    <div className="playlist-save">
      <button type="button" className="btn btn-secondary" onClick={save} disabled={state.saving}>
        {state.saving ? 'Saving…' : 'Save as playlist'}
      </button>
      {/* 403: a login from before this button, or Spotify not letting the app write */}
      {state.error?.status === 403 ? (
        <p className="playlist-error" role="alert">
          Spotify did not allow it. <a href={`${BACKEND_URL}/login`}>Log in again</a> to give
          TrackBack permission to create playlists, then try once more.
        </p>
      ) : state.error ? (
        <p className="playlist-error" role="alert">{state.error.message}</p>
      ) : null}
    </div>
  );
};

const RankList = ({ kind, range, label }) => {
  const { items, loading, error } = useTopItems(KINDS[kind].endpoint, kind, range);

  return (
    <section className="jcard" aria-label={label}>
      {label && <h2 className="jcard-label">{label}</h2>}
      {error ? (
        <div className="error-message">{error}</div>
      ) : loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <p className="jcard-empty">
          Spotify has no top {kind} for this period yet. Listen for a while and check back.
        </p>
      ) : (
        <>
          <ol className="rank-list">
            {items.map((item, i) => (
              <li key={item.spotify_url || i}>
                <a
                  href={item.spotify_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rank-row"
                  aria-label={`${i + 1}. ${item.name}${item.artist ? `, ${item.artist}` : ''}. Open in Spotify`}
                >
                  <span className="rank">
                    <span style={{ animationDelay: `${Math.min(i, 15) * 25}ms` }}>{i + 1}</span>
                  </span>
                  {item.image ? (
                    <img src={item.image} alt="" className="rank-img" width="40" height="40" loading="lazy" />
                  ) : (
                    <span className="rank-img" />
                  )}
                  <span className="rank-text">
                    <span className="rank-title">{item.name}</span>
                    {item.artist && <span className="rank-sub">{item.artist}</span>}
                  </span>
                  <span className="rank-open" aria-hidden="true">Open</span>
                </a>
              </li>
            ))}
          </ol>
          {kind === 'tracks' && <SavePlaylist range={range} />}
        </>
      )}
    </section>
  );
};

const TopList = ({ kind }) => {
  const [range, setRange] = useState('medium_term');
  const wide = useWide();

  return (
    <div className="top-list">
      <div className="page-head">
        <h1 className="page-title">{KINDS[kind].title}</h1>
        <SpotifyAttribution />
      </div>

      {wide ? (
        <div className="rank-columns">
          {RANGES.map(([r, label]) => <RankList key={r} kind={kind} range={r} label={label} />)}
        </div>
      ) : (
        <>
          <TimeRangeSelector value={range} onChange={setRange} />
          {/* key: a new range remounts the list, so the rank counter rolls again */}
          <RankList key={range} kind={kind} range={range} />
        </>
      )}
    </div>
  );
};

export default TopList;
