import React, { useMemo } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useFile } from '../context/FileContext';
import { top, totals, yearsOf } from '../file/history';
import '../styles/TopList.css';
import '../styles/FileMode.css';

const ext = { target: '_blank', rel: 'noopener noreferrer' };

const n = (value, one, many) => `${value.toLocaleString()} ${value === 1 ? one : many}`;
const hours = (ms) => (ms < 36e5 ? n(Math.round(ms / 6e4), 'minute', 'minutes') : n(Math.round(ms / 36e5), 'hour', 'hours'));
const day = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

// spotify:track:ID -> its page; artists and shows have no ID in the export, so they get a search
const spotifyUrl = (row, demo) => {
  if (demo) return null;
  if (row.uri) {
    const [, type, id] = row.uri.split(':');
    return `https://open.spotify.com/${type}/${id}`;
  }
  return row.by === '' ? `https://open.spotify.com/search/${encodeURIComponent(row.name)}` : null;
};

const COUNTED_NOTE = 'A play counts once it has run for 30 seconds.';

const Row = ({ rank, row, demo, measure }) => {
  const url = spotifyUrl(row, demo);
  const label = measure === 'time' ? hours(row.ms) : n(row.plays, 'play', 'plays');
  const content = (
    <>
      <span className="rank"><span>{rank}</span></span>
      <span className="rank-text">
        <span className="rank-title">{row.name}</span>
        {row.by && <span className="rank-sub">{row.by}</span>}
      </span>
      <span className="file-count">{label}</span>
    </>
  );
  return (
    <li>
      {url ? (
        <a href={url} {...ext} className="rank-row file-row" aria-label={`${rank}. ${row.name}${row.by ? `, ${row.by}` : ''}: ${label}. Open in Spotify`}>
          {content}
        </a>
      ) : (
        <div className="rank-row file-row">{content}</div>
      )}
    </li>
  );
};

const RankCard = ({ title, rows, demo, measure, more }) => (
  <section className="jcard" aria-label={title}>
    <h2 className="jcard-label">{title}</h2>
    {rows.length ? (
      <ol className="rank-list">
        {rows.map((row, i) => <Row key={i} rank={i + 1} row={row} demo={demo} measure={measure} />)}
      </ol>
    ) : (
      <p className="jcard-empty">Nothing played in this period.</p>
    )}
    {more && <Link to={more[0]} className="jcard-more">{more[1]}</Link>}
  </section>
);

// Without a file, the views send the user to the upload page
const useHistory = () => {
  const file = useFile();
  return file.history ? file : null;
};

const DemoNote = ({ demo }) =>
  demo ? <p className="file-demo-note">Made-up data: none of these tracks exist.</p> : null;

export const Summary = () => {
  const { history, demo, forget } = useFile();
  const sum = useMemo(() => totals(history), [history]);
  const tracks = useMemo(() => top(history, 'track', undefined, 5), [history]);
  const artists = useMemo(() => top(history, 'artist', undefined, 5), [history]);
  const shows = useMemo(() => top(history, 'show', undefined, 5), [history]);

  return (
    <>
      <h1 className="page-title">{demo ? 'Made-up history' : 'Your Spotify history'}</h1>
      <DemoNote demo={demo} />
      <div className="file-summary">
        <section className="jcard tape-card" aria-label="On this tape">
          <h2 className="jcard-label">On this tape</h2>
          <dl className="tape">
            <dt>Recorded</dt>
            <dd>{day(sum.first)} to {day(sum.last)}</dd>
            <dt>Music</dt>
            <dd>{hours(sum.ms)}, {n(sum.plays, 'play', 'plays')}</dd>
            <dt>Tracks</dt>
            <dd>{n(sum.tracks, 'track', 'tracks')} by {n(sum.artists, 'artist', 'artists')}</dd>
            {sum.episodes > 0 && (
              <>
                <dt>Podcasts</dt>
                <dd>{hours(sum.podcastMs)}, {n(sum.episodes, 'episode', 'episodes')}</dd>
              </>
            )}
          </dl>
          <p className="file-note">{COUNTED_NOTE}</p>
        </section>
        <RankCard title="Most played tracks" rows={tracks} demo={demo} more={['/file/tracks', 'All tracks, by year']} />
        <RankCard title="Most played artists" rows={artists} demo={demo} more={['/file/artists', 'All artists, by year']} />
        {shows.length > 0 && <RankCard title="Podcasts" rows={shows} demo={demo} measure="time" />}
      </div>
      <div className="file-forget">
        <p className="file-note">
          {demo ? 'Close it to load your own file.' : 'Your file stays in this tab only. Closing or reloading the tab forgets it.'}
        </p>
        <button type="button" className="btn btn-secondary" onClick={forget}>Close file</button>
      </div>
    </>
  );
};

const KINDS = {
  tracks: { title: 'Most played tracks', group: 'track' },
  artists: { title: 'Most played artists', group: 'artist' },
};

export const FileTop = ({ kind }) => {
  const file = useHistory();
  const [params, setParams] = useSearchParams();
  const years = useMemo(() => (file ? yearsOf(file.history) : []), [file]);
  const year = years.includes(Number(params.get('year'))) ? Number(params.get('year')) : undefined;
  const { title, group } = KINDS[kind];
  const rows = useMemo(() => (file ? top(file.history, group, year) : []), [file, group, year]);
  if (!file) return <Navigate to="/file" replace />;

  return (
    <main className="file-page">
      <h1 className="page-title">{title}</h1>
      <DemoNote demo={file.demo} />
      {/* Years can be many: the row scrolls sideways instead of wrapping */}
      <div className="time-range-selector year-selector" role="group" aria-label="Year">
        {[undefined, ...years].map((y) => (
          <button
            key={y ?? 'all'}
            type="button"
            className={y === year ? 'active' : ''}
            aria-pressed={y === year}
            onClick={() => setParams(y ? { year: y } : {}, { replace: true })}
          >
            {y ?? 'All time'}
          </button>
        ))}
      </div>
      <div className="file-list">
        <RankCard key={`${kind}-${year}`} title={year ?? 'All time'} rows={rows} demo={file.demo} />
        <p className="file-note">{COUNTED_NOTE} Top 50.</p>
      </div>
    </main>
  );
};

export const Years = () => {
  const file = useHistory();
  const rows = useMemo(
    () =>
      file
        ? yearsOf(file.history).map((year) => ({
            year,
            sum: totals(file.history, year),
            track: top(file.history, 'track', year, 1)[0],
            artist: top(file.history, 'artist', year, 1)[0],
          }))
        : [],
    [file],
  );
  if (!file) return <Navigate to="/file" replace />;

  return (
    <main className="file-page">
      <h1 className="page-title">Year by year</h1>
      <DemoNote demo={file.demo} />
      <ol className="years">
        {rows.map(({ year, sum, track, artist }) => (
          <li key={year} className="jcard year-card">
            <h2 className="year-label">{year}</h2>
            <div className="year-body">
              <p className="year-total">
                {hours(sum.ms)} of music, {n(sum.plays, 'play', 'plays')}
                {sum.podcastMs > 0 && `; ${hours(sum.podcastMs)} of podcasts`}
              </p>
              {artist && <p><span className="year-key">Top artist</span> {artist.name}</p>}
              {track && <p><span className="year-key">Top track</span> {track.name}, {track.by}</p>}
              <p className="year-links">
                <Link to={`/file/tracks?year=${year}`}>Tracks of {year}</Link>
                <Link to={`/file/artists?year=${year}`}>Artists of {year}</Link>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
};
