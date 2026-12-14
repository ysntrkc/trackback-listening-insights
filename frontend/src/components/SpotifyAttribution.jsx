import React from 'react';

// Official full logo (Spotify design guidelines): at least 70px wide, black on light, white on dark
const SpotifyAttribution = () => (
  <a href="https://open.spotify.com" target="_blank" rel="noopener noreferrer" className="spotify-attribution">
    <picture>
      <source srcSet="/spotify/logo-white.svg" media="(prefers-color-scheme: dark)" />
      <img src="/spotify/logo-black.svg" alt="Data from Spotify" width="88" height="24" />
    </picture>
  </a>
);

export default SpotifyAttribution;
