import React from 'react';
import { Link } from 'react-router-dom';
import '../styles/Legal.css';

const UPDATED = '15 December 2026';
const CONTACT = 'https://github.com/ysntrkc/trackback-listening-insights/issues';
const SPOTIFY_APPS = 'https://www.spotify.com/account/apps/';

const ext = { target: '_blank', rel: 'noopener noreferrer' };

export const Privacy = () => (
  <article className="legal">
    <h1>Privacy policy</h1>
    <p className="legal-updated">Last updated {UPDATED}</p>
    <p>
      TrackBack is a free, non-commercial hobby project. This policy explains what happens to your
      data when you use it. Your use of TrackBack is subject to this policy.
    </p>

    <h2>What TrackBack reads from Spotify</h2>
    <p>When you log in with Spotify, you allow TrackBack to read:</p>
    <ul>
      <li>your Spotify display name, profile picture and profile link;</li>
      <li>your top tracks and top artists for the last 4 weeks, 6 months and year;</li>
      <li>the track you are playing now and the last 50 tracks you played.</li>
    </ul>
    <p>
      TrackBack asks Spotify for this data each time you open a page, only to show it back to you.
      While the Now playing page is open and visible, it asks again every 30 seconds.
      It does not read your email address, followers, playlists or anything else.
    </p>
    <p>
      TrackBack changes your Spotify account only when you select <strong>Save as playlist</strong>:
      it then creates a private playlist with the tracks of that list. It does not read or change
      your other playlists.
    </p>

    <h2>If you upload your Spotify data file</h2>
    <p>
      Spotify lets you download your data from your account's privacy page. If you give that file
      to TrackBack, your browser reads it on your device. The file is never sent to TrackBack's
      server or anyone else.
    </p>
    <ul>
      <li>
        TrackBack opens only the listening history files in it, and from each play keeps only the
        time, how long it played, the track or episode, the artist or show, the album and the
        Spotify link. It ignores everything else, such as IP address, device, username and country.
      </li>
      <li>
        The result stays in the memory of that browser tab. Closing or reloading the tab deletes it.
      </li>
    </ul>

    <h2>What is stored, and where</h2>
    <ul>
      <li>
        <strong>On our server: nothing.</strong> There is no database. Your Spotify data passes
        through the server to your browser and is not saved.
      </li>
      <li>
        <strong>In your browser:</strong> a session token in local storage. It holds the access
        token Spotify gives TrackBack and expires within 1 hour. A login cookie lets TrackBack get
        a new session token without asking you to log in again (see Cookies). Pages you open are
        kept in session storage for up to 5 minutes so they load faster. Logging out deletes all
        three, and closing the tab deletes the cached pages.
      </li>
      <li>
        <strong>Server logs:</strong> the web server records each request (IP address, time, page or
        API path, browser type) for security and troubleshooting. These logs are deleted after 14
        days.
      </li>
    </ul>

    <h2>Who your data is shared with</h2>
    <p>
      Nobody. TrackBack does not sell, share or analyse your data, and has no ads or analytics.
      Requests go only to Spotify. The server is rented from Oracle Cloud, which hosts it but does
      not use the data.
    </p>

    <h2>Cookies</h2>
    <p>TrackBack sets two cookies, both needed for logging in:</p>
    <ul>
      <li>
        <code>oauth_state</code> protects the login against forgery. It expires after 10 minutes.
      </li>
      <li>
        <code>refresh</code> keeps you logged in. It holds the refresh token Spotify gives
        TrackBack, only the server can read it, and it expires 6 months after you logged in, which
        is Spotify's limit. Logging out deletes it.
      </li>
    </ul>
    <p>
      No third party can place cookies through TrackBack. You can block or delete cookies in your
      browser settings: without them, logging in does not work, and deleting <code>refresh</code>
      logs you out.
    </p>

    <h2>How to disconnect</h2>
    <ol>
      <li>Select <strong>Log out</strong> in TrackBack. This deletes the session from your browser.</li>
      <li>
        Open <a href={SPOTIFY_APPS} {...ext}>spotify.com/account/apps</a>, find TrackBack and
        select <strong>Remove access</strong>. TrackBack can then no longer read your Spotify data.
      </li>
    </ol>
    <p>TrackBack keeps no copy of your Spotify data, so there is nothing left to delete.</p>

    <h2>Children</h2>
    <p>TrackBack is not meant for children. Do not use it if you are under 16.</p>

    <h2>Contact</h2>
    <p>
      Questions about your data: open an issue on <a href={CONTACT} {...ext}>GitHub</a>.
    </p>
    <p>
      Spotify handles your Spotify account under its own{' '}
      <a href="https://www.spotify.com/legal/privacy-policy/" {...ext}>privacy policy</a>.
      See also the <Link to="/terms">terms of use</Link>.
    </p>
  </article>
);

export const Terms = () => (
  <article className="legal">
    <h1>Terms of use</h1>
    <p className="legal-updated">Last updated {UPDATED}</p>
    <p>
      TrackBack is a free, non-commercial hobby app that shows you your own Spotify listening data.
      It is not made, endorsed or supported by Spotify. By logging in, you agree to these terms and
      to the <Link to="/privacy">privacy policy</Link>.
    </p>

    <h2>No warranties</h2>
    <p>
      TrackBack is provided as is. Neither the developer nor Spotify makes any warranty or
      representation about it. All implied warranties for the Spotify Platform, the Spotify Service
      and Spotify Content are disclaimed, including merchantability, fitness for a particular
      purpose and non-infringement.
    </p>

    <h2>Who is responsible</h2>
    <p>
      The developer of TrackBack, not Spotify, is responsible for TrackBack. Spotify and other third
      parties have no liability for it.
    </p>

    <h2>What you may not do</h2>
    <ul>
      <li>Modify or create derivative works based on the Spotify Platform, Spotify Service or Spotify Content.</li>
      <li>
        Decompile, reverse-engineer, disassemble or otherwise reduce the Spotify Platform, Spotify
        Service or Spotify Content to source code or another human-readable form, to the full extent
        the law allows.
      </li>
    </ul>

    <h2>Spotify can enforce these terms</h2>
    <p>
      Spotify is a third-party beneficiary of these terms and is entitled to enforce them directly.
      Your Spotify account itself stays under Spotify's own terms of use.
    </p>

    <h2>Age</h2>
    <p>You must be 16 or older to use TrackBack.</p>

    <h2>Changes and ending</h2>
    <p>
      TrackBack may change or stop at any time. You can stop using it at any time: log out and
      remove its access at{' '}
      <a href="https://www.spotify.com/account/apps/" {...ext}>spotify.com/account/apps</a>.
    </p>

    <h2>Contact</h2>
    <p>
      Open an issue on{' '}
      <a href="https://github.com/ysntrkc/trackback-listening-insights/issues" {...ext}>GitHub</a>.
    </p>
  </article>
);
