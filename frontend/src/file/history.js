// Reads the listening history in Spotify's data export, in the browser.
// Only the fields toPlay copies survive: IP address, user agent, username, country and the
// rest of each record are dropped as it is read.

// Spotify names its history files Streaming_History_Audio_*, Streaming_History_Video_*,
// endsong_* (extended history) and StreamingHistory_music_*, StreamingHistory_podcast_*
// (account data). Other files in the ZIP (payments, identity...) are never opened.
export const isHistoryFile = (path) => /(^|\/)(streaming_?history|endsong)[^/]*\.json$/i.test(path);

const MAX_MS = 2 ** 32 - 1;

const play = (t, ms, kind, name, by, album, uri) =>
  Number.isFinite(t) && Number.isFinite(ms) && ms >= 0 && name
    ? { t, ms: Math.min(ms, MAX_MS), kind, name, by: by || '', album: album || '', uri: uri || '' }
    : null;

// One record of either format -> a play, or null (audiobooks, unknown items, bad rows)
export const toPlay = (r) => {
  if (!r || typeof r !== 'object') return null;
  if ('ts' in r && 'ms_played' in r) {
    const track = r.master_metadata_track_name;
    return track
      ? play(Date.parse(r.ts), r.ms_played, 'track', track, r.master_metadata_album_artist_name,
          r.master_metadata_album_album_name, r.spotify_track_uri)
      : play(Date.parse(r.ts), r.ms_played, 'episode', r.episode_name, r.episode_show_name, '',
          r.spotify_episode_uri);
  }
  if ('endTime' in r && 'msPlayed' in r) {
    // Account data times are UTC, written as "2024-01-31 18:05"
    const t = Date.parse(`${String(r.endTime).replace(' ', 'T')}Z`);
    return r.trackName
      ? play(t, r.msPlayed, 'track', r.trackName, r.artistName)
      : play(t, r.msPlayed, 'episode', r.episodeName, r.podcastName);
  }
  return null;
};

const isExtended = (r) => r && typeof r === 'object' && 'ts' in r;

// Parsed JSON files -> { items, t, ms, item }: one row per play, oldest first, in typed arrays
// so a 10-year history stays small. items[item[i]] is what play i was.
export const collect = (files) => {
  const lists = files.filter(Array.isArray);
  // Account data repeats the last year of the extended history: use it only on its own
  const extended = lists.map((list) => list.filter(isExtended));
  const sources = extended.some((list) => list.length) ? extended : lists;
  const items = [];
  const ids = new Map();
  // play key -> the most times one file has it. Within a file every row is a real play
  // (account data times are per minute, so two short plays can match); across files the
  // same rows are the same plays, from a file added twice or two exports that overlap.
  const plays = new Map();
  for (const list of sources) {
    const counts = new Map();
    for (const record of list) {
      const p = toPlay(record);
      if (!p) continue;
      const key = p.uri || `${p.kind}\n${p.name}\n${p.by}`;
      let id = ids.get(key);
      if (id === undefined) {
        id = items.push({ kind: p.kind, name: p.name, by: p.by, album: p.album, uri: p.uri }) - 1;
        ids.set(key, id);
      }
      const playKey = `${p.t}|${id}|${p.ms}`;
      const seen = counts.get(playKey);
      if (seen) seen.count += 1;
      else counts.set(playKey, { row: [p.t, p.ms, id], count: 1 });
    }
    for (const [playKey, entry] of counts) {
      if ((plays.get(playKey)?.count ?? 0) < entry.count) plays.set(playKey, entry);
    }
  }
  const rows = [...plays.values()].flatMap(({ row, count }) => Array(count).fill(row));
  rows.sort((a, b) => a[0] - b[0]);
  return {
    items,
    t: Float64Array.from(rows, (r) => r[0]),
    ms: Uint32Array.from(rows, (r) => r[1]),
    item: Uint32Array.from(rows, (r) => r[2]),
  };
};

// Made-up history in the extended format, for trying TrackBack without a file.
// Seeded, so the same day gives the same data. No URIs: the tracks do not exist.
export const demoRecords = (now = Date.now(), years = 4) => {
  let seed = 20261215;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const A = ['Paper', 'Static', 'Night', 'Slow', 'Harbour', 'Glass', 'Velvet', 'Neon', 'Quiet', 'Copper', 'Late', 'Blue'];
  const B = ['Moon', 'Bloom', 'Train', 'Signal', 'Lights', 'Road', 'Hours', 'Tide', 'Room', 'Wave', 'Garden', 'Engine'];
  const artists = ['Blue Well', 'Coast Mode', 'Tulip Axis', 'Tape 9', 'Room 214', 'The Long Afternoons',
    'Mira Sol', 'Fog Lamp', 'Kite District', 'June Parade', 'Low Orbit', 'Saltwater Choir',
    'Hollow Pines', 'Dot Matrix', 'Ada Bloom', 'The Spare Keys'].map((name, i) => ({
    name,
    weight: 1 / (1 + 0.4 * i),
    peak: i % (years + 1), // the year this artist was on repeat
    album: `${pick(A)} ${pick(B)}`,
    tracks: Array.from({ length: 4 + Math.floor(rand() * 6) }, () => `${pick(A)} ${pick(B)}`),
  }));
  const shows = [['Two Cups of Physics', 'Episode'], ['The Slow News Hour', 'Edition']];
  const day = 864e5;
  const start = now - years * 365 * day;
  const records = [];
  for (let d = start; d < now; d += day) {
    const year = Math.floor((d - start) / (365 * day));
    const weights = artists.map((a) => a.weight * (1 + 12 * Math.exp(-((year - a.peak) ** 2))));
    const total = weights.reduce((s, w) => s + w, 0);
    const count = rand() < 0.08 ? 0 : 8 + Math.floor(rand() * 40);
    for (let n = 0; n < count; n += 1) {
      const ts = new Date(d + (7 + rand() * 17) * 36e5).toISOString().replace(/\.\d+Z$/, 'Z');
      if (rand() < 0.04) {
        const [show, label] = pick(shows);
        records.push({ ts, ms_played: Math.floor((8 + rand() * 45) * 6e4), master_metadata_track_name: null,
          episode_name: `${label} ${1 + Math.floor((d - start) / (7 * day))}`, episode_show_name: show });
        continue;
      }
      let r = rand() * total;
      const artist = artists.find((_, i) => (r -= weights[i]) < 0) ?? artists[0];
      // Earlier tracks of an artist get played more
      const track = artist.tracks[Math.floor(artist.tracks.length * rand() ** 2)];
      const skipped = rand() < 0.25;
      records.push({ ts, ms_played: Math.floor((skipped ? 1 + rand() * 25 : 140 + rand() * 160) * 1000),
        master_metadata_track_name: track, master_metadata_album_artist_name: artist.name,
        master_metadata_album_album_name: artist.album, skipped });
    }
  }
  return records;
};

// A play counts once it has run for 30 seconds; shorter ones still add to listening time
export const COUNTED_MS = 30000;

// [start, end) of a calendar year in local time; no year means all time
const span = (year) =>
  year == null ? [-Infinity, Infinity] : [new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime()];

// Years with plays, newest first
export const yearsOf = (h) => {
  const first = new Date(h.t[0]).getFullYear();
  const last = new Date(h.t[h.t.length - 1]).getFullYear();
  return Array.from({ length: last - first + 1 }, (_, i) => last - i);
};

// Listening totals for one year or all time; music and podcasts apart
export const totals = (h, year) => {
  const [from, to] = span(year);
  const sum = { ms: 0, plays: 0, podcastMs: 0, first: null, last: null };
  const tracks = new Set();
  const artists = new Set();
  const episodes = new Set();
  for (let i = 0; i < h.t.length; i += 1) {
    if (h.t[i] < from || h.t[i] >= to) continue;
    const id = h.item[i];
    const item = h.items[id];
    sum.first ??= h.t[i];
    sum.last = h.t[i];
    if (item.kind === 'episode') {
      sum.podcastMs += h.ms[i];
      episodes.add(id);
      continue;
    }
    sum.ms += h.ms[i];
    if (h.ms[i] >= COUNTED_MS) {
      sum.plays += 1;
      tracks.add(id);
      if (item.by) artists.add(item.by);
    }
  }
  return { ...sum, tracks: tracks.size, artists: artists.size, episodes: episodes.size };
};

// Most played tracks or artists (by counted plays), or podcast shows (by time), for one year
// or all time: [{ name, by, uri, plays, ms }]
export const top = (h, group, year, limit = 50) => {
  const [from, to] = span(year);
  const kind = group === 'show' ? 'episode' : 'track';
  const rows = new Map();
  for (let i = 0; i < h.t.length; i += 1) {
    if (h.t[i] < from || h.t[i] >= to) continue;
    const item = h.items[h.item[i]];
    if (item.kind !== kind) continue;
    const key = group === 'track' ? h.item[i] : item.by;
    if (key === '') continue;
    let row = rows.get(key);
    if (!row) {
      row = group === 'track'
        ? { name: item.name, by: item.by, uri: item.uri, plays: 0, ms: 0 }
        : { name: item.by, by: '', uri: '', plays: 0, ms: 0 };
      rows.set(key, row);
    }
    row.ms += h.ms[i];
    if (h.ms[i] >= COUNTED_MS) row.plays += 1;
  }
  const list = [...rows.values()];
  return (group === 'show'
    ? list.sort((a, b) => b.ms - a.ms)
    : list.filter((r) => r.plays > 0).sort((a, b) => b.plays - a.plays || b.ms - a.ms)
  ).slice(0, limit);
};
