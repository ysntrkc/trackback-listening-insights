import React, { useState } from 'react';
import { useFile } from '../context/FileContext';
import Loading from './Loading';
import '../styles/TopList.css';
import '../styles/FileMode.css';

const ext = { target: '_blank', rel: 'noopener noreferrer' };
const date = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });

const Upload = ({ error, readFiles, readDemo }) => {
  const [over, setOver] = useState(false);
  const drop = (e) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files.length) readFiles(e.dataTransfer.files);
  };

  return (
    <>
      <h1 className="page-title">Upload your Spotify data</h1>
      <p className="file-lead">
        See everything you have played since you opened your Spotify account. TrackBack reads the
        file in your browser: it is never uploaded, and it is gone when you close the tab.
      </p>
      <div className="file-grid">
        <section className="jcard" aria-label="Your file">
          <h2 className="jcard-label">Your file</h2>
          <div className="file-body">
            <label
              className={`drop${over ? ' is-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={drop}
            >
              <input
                type="file"
                multiple
                accept=".zip,.json"
                className="drop-input"
                onChange={(e) => {
                  if (e.target.files.length) readFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <span className="drop-title">Drop the ZIP from Spotify here</span>
              <span className="drop-sub">
                or <span className="drop-pick">choose it</span>. The JSON files inside the ZIP work too.
              </span>
            </label>
            {error && <div className="error-message" role="alert">{error}</div>}
            <div className="file-demo">
              <p>No file yet? See how it looks first.</p>
              <button type="button" className="btn btn-secondary" onClick={readDemo}>
                Try it with made-up data
              </button>
            </div>
          </div>
        </section>
        <section className="jcard" aria-label="How to get your file">
          <h2 className="jcard-label">How to get your file</h2>
          <ol className="file-steps">
            <li>
              Open the <a href="https://www.spotify.com/account/privacy/" {...ext}>privacy page of your
              Spotify account</a>.
            </li>
            <li>Under <strong>Download your data</strong>, tick <strong>Extended streaming history</strong> and request it.</li>
            <li>Confirm the request in the email Spotify sends you.</li>
            <li>When Spotify emails you that your data is ready, download the ZIP and drop it here. This can take several days or weeks.</li>
          </ol>
          <p className="file-note">
            <strong>Account data</strong> comes sooner but covers only the last year. TrackBack reads
            that too.
          </p>
        </section>
      </div>
    </>
  );
};

// Shown once the file is read; the views of the history come next
const Loaded = ({ history, demo, forget }) => {
  const plays = history.t.length;
  const count = (kind) => history.items.filter((i) => i.kind === kind).length;
  return (
    <>
      <h1 className="page-title">{demo ? 'Made-up history' : 'Your Spotify history'}</h1>
      <section className="jcard file-loaded" aria-label="File read">
        <h2 className="jcard-label">{demo ? 'Made-up data' : 'File read'}</h2>
        <div className="file-body">
          <p>
            {plays.toLocaleString()} plays from {date(history.t[0])} to {date(history.t[plays - 1])}:{' '}
            {count('track').toLocaleString()} different tracks and {count('episode').toLocaleString()} podcast
            episodes.
          </p>
          <p className="file-note">
            {demo
              ? 'None of these tracks exist: they show what TrackBack does with a real file.'
              : 'It stays in this tab only. Closing or reloading the tab forgets it.'}
          </p>
          <button type="button" className="btn btn-secondary" onClick={forget}>
            {demo ? 'Back to upload' : 'Forget this file'}
          </button>
        </div>
      </section>
    </>
  );
};

const FileMode = () => {
  const file = useFile();
  return (
    <main className="file-page">
      {file.reading ? (
        <div className="file-reading" role="status">
          <Loading />
          <p>Reading your files…</p>
        </div>
      ) : file.history ? (
        <Loaded {...file} />
      ) : (
        <Upload {...file} />
      )}
    </main>
  );
};

export default FileMode;
