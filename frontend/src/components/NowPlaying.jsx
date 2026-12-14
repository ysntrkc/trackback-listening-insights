import React, { useEffect, useState } from 'react';
import { api, BACKEND_URL } from '../utils/api';
import Loading from './Loading';
import SpotifyAttribution from './SpotifyAttribution';
import '../styles/TopList.css';
import '../styles/NowPlaying.css';

const POLL_MS = 30000;
const ext = { target: '_blank', rel: 'noopener noreferrer' };

// Asks Spotify every 30 s, and only while the tab is visible (Terms IV.2.4.2: no needless calls)
const useNowPlaying = () => {
  // wakes counts returns to the tab: plays from while it was hidden need a reload
  const [state, setState] = useState({ track: null, loading: true, error: null, polls: 0, wakes: 0 });

  useEffect(() => {
    let timer;
    let stopped = false;
    const load = () =>
      api.get('/now-playing', {}, { live: true })
        .then((r) => !stopped && setState((s) => ({ ...s, track: r.data, loading: false, error: null, polls: s.polls + 1 })))
        .catch((error) => !stopped && setState((s) => ({ ...s, loading: false, error })));
    const restart = () => {
      clearInterval(timer);
      if (document.visibilityState === 'visible') {
        setState((s) => ({ ...s, wakes: s.wakes + 1 }));
        load();
        timer = setInterval(load, POLL_MS);
      }
    };
    restart();
    document.addEventListener('visibilitychange', restart);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', restart);
    };
  }, []);

  return state;
};

// Reloads when the playing track changes (the one before it has just joined the history)
// and when the user comes back to the tab. After a failure it retries on each poll.
const useRecentPlays = (nowKey, polls, wakes) => {
  const [state, setState] = useState({ plays: [], loading: true, error: null });
  const retry = state.error ? polls : 0;

  useEffect(() => {
    if (nowKey === null) return undefined;
    let ignore = false;
    api.get('/recently-played', {}, { live: true })
      .then((r) => !ignore && setState({ plays: r.data.plays, loading: false, error: null }))
      .catch((error) => !ignore && setState((s) => ({ ...s, loading: false, error })));
    return () => { ignore = true; };
  }, [nowKey, retry, wakes]);

  return state;
};

const time = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const dayLabel = (d) => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};

// Plays split by day, newest first, so each row only needs its time
const byDay = (plays) => {
  const groups = [];
  for (const play of plays) {
    const at = new Date(play.played_at);
    const label = dayLabel(at);
    if (groups.at(-1)?.label !== label) groups.push({ label, plays: [] });
    groups.at(-1).plays.push({ ...play, at });
  }
  return groups;
};

const NowCard = ({ track, loading, error }) => (
  <section className="jcard now-card" aria-label="Playing now">
    <h2 className="jcard-label">{track ? (track.is_playing ? 'Playing now' : 'Paused') : 'Now'}</h2>
    {error ? (
      <div className="error-message">{error.message}</div>
    ) : loading ? (
      <Loading />
    ) : !track ? (
      <p className="jcard-empty">
        Nothing is playing. Start a track on Spotify and it shows up here within 30 seconds.
      </p>
    ) : (
      <div className="now-body">
        {track.image && <img src={track.image} alt="" className="now-img" width="300" height="300" />}
        <div className="now-text">
          <p className="now-title">{track.name}</p>
          <p className="now-artist">{track.artist}</p>
          {track.spotify_url && (
            <a href={track.spotify_url} {...ext} className="btn btn-primary now-open">Open in Spotify</a>
          )}
        </div>
      </div>
    )}
  </section>
);

// A local file has no Spotify page: its row is plain text
const PlayRow = ({ play, children }) =>
  play.spotify_url ? (
    <a
      href={play.spotify_url}
      {...ext}
      className="rank-row play-row"
      aria-label={`${time(play.at)}: ${play.name}, ${play.artist}. Open in Spotify`}
    >
      {children}
      <span className="rank-open" aria-hidden="true">Open</span>
    </a>
  ) : (
    <div className="rank-row play-row">{children}</div>
  );

const RecentList = ({ plays, loading, error }) => (
  <section className="jcard" aria-label="Recently played">
    <h2 className="jcard-label">Recently played</h2>
    {error ? (
      <div className="error-message">{error.message}</div>
    ) : loading ? (
      <Loading />
    ) : plays.length === 0 ? (
      <p className="jcard-empty">No plays yet. Tracks show up here after you listen on Spotify.</p>
    ) : (
      byDay(plays).map((group) => (
        <div key={group.label} className="day-group">
          <h3 className="day-head">{group.label}</h3>
          <ol className="rank-list">
            {group.plays.map((play) => (
              <li key={play.played_at}>
                <PlayRow play={play}>
                  <time className="play-time" dateTime={play.played_at}>{time(play.at)}</time>
                  {play.image ? (
                    <img src={play.image} alt="" className="rank-img" width="40" height="40" loading="lazy" />
                  ) : (
                    <span className="rank-img" />
                  )}
                  <span className="rank-text">
                    <span className="rank-title">{play.name}</span>
                    <span className="rank-sub">{play.artist}</span>
                  </span>
                </PlayRow>
              </li>
            ))}
          </ol>
        </div>
      ))
    )}
  </section>
);

const NowPlaying = () => {
  const now = useNowPlaying();
  const nowKey = now.loading ? null : now.track ? now.track.spotify_url ?? now.track.name : 'none';
  const recent = useRecentPlays(nowKey, now.polls, now.wakes);

  // Logins from before this page existed lack its Spotify permissions
  if ([now.error, recent.error].some((e) => e?.status === 403)) {
    return (
      <div className="top-list">
        <h1 className="page-title">Now playing</h1>
        <section className="jcard reconsent">
          <p>
            TrackBack can now show what you are playing and your recent tracks. Spotify needs your
            permission for that: log in again to allow it.
          </p>
          <a href={`${BACKEND_URL}/login`} className="btn btn-primary">Log in with Spotify</a>
        </section>
      </div>
    );
  }

  return (
    <div className="top-list">
      <div className="page-head">
        <h1 className="page-title">Now playing</h1>
        <SpotifyAttribution />
      </div>
      <div className="now-grid">
        <NowCard {...now} />
        <RecentList {...recent} />
      </div>
    </div>
  );
};

export default NowPlaying;
