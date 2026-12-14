// Run with: npm test (synthetic records only; never put a real export in a test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collect, demoRecords, isHistoryFile, toPlay } from './history.js';

const extended = {
  ts: '2024-03-01T10:00:00Z',
  username: 'someone',
  platform: 'android',
  ms_played: 200000,
  conn_country: 'XX',
  ip_addr: '192.0.2.1',
  master_metadata_track_name: 'Song',
  master_metadata_album_artist_name: 'Band',
  master_metadata_album_album_name: 'Record',
  spotify_track_uri: 'spotify:track:abc',
  episode_name: null,
};

test('keeps only the listed fields: no IP, username or country', () => {
  assert.deepEqual(toPlay(extended), {
    t: Date.parse('2024-03-01T10:00:00Z'), ms: 200000, kind: 'track', name: 'Song', by: 'Band',
    album: 'Record', uri: 'spotify:track:abc',
  });
});

test('reads episodes, account data in UTC, and skips audiobooks and junk', () => {
  const episode = { ts: '2024-03-01T11:00:00Z', ms_played: 6e5, master_metadata_track_name: null,
    episode_name: 'Ep 1', episode_show_name: 'Show', spotify_episode_uri: 'spotify:episode:x' };
  assert.equal(toPlay(episode).kind, 'episode');
  assert.equal(toPlay(episode).by, 'Show');
  const basic = { endTime: '2024-01-31 18:05', artistName: 'Band', trackName: 'Song', msPlayed: 1000 };
  assert.equal(toPlay(basic).t, Date.parse('2024-01-31T18:05:00Z'));
  assert.equal(toPlay({ ts: '2024-03-01T10:00:00Z', ms_played: 5, audiobook_title: 'Book' }), null);
  assert.equal(toPlay({ ts: 'not a date', ms_played: 5, master_metadata_track_name: 'x' }), null);
  assert.equal(toPlay('text'), null);
});

test('collect: oldest first, one item per track, duplicates dropped, extended wins', () => {
  const later = { ...extended, ts: '2024-03-02T10:00:00Z' };
  const basic = [{ endTime: '2024-03-01 10:00', artistName: 'Band', trackName: 'Song', msPlayed: 200000 }];
  const h = collect([[later, extended], [extended], basic, { not: 'a list' }]);
  assert.deepEqual([...h.t], [Date.parse(extended.ts), Date.parse(later.ts)]);
  assert.equal(h.items.length, 1);
  assert.deepEqual([...h.item], [0, 0]);
  // Account data alone is used when there is no extended history
  assert.equal(collect([basic]).t.length, 1);
});

test('collect: two plays in the same minute of one file both count, a repeated file does not', () => {
  const skip = { endTime: '2024-03-01 10:00', artistName: 'Band', trackName: 'Song', msPlayed: 0 };
  assert.equal(collect([[skip, skip]]).t.length, 2);
  assert.equal(collect([[skip, skip], [skip, skip]]).t.length, 2);
  assert.equal(collect([[skip, skip], [skip]]).t.length, 2);
});

test('only history files are opened from the ZIP', () => {
  assert.ok(isHistoryFile('Spotify Extended Streaming History/Streaming_History_Audio_2019-2020_3.json'));
  assert.ok(isHistoryFile('Spotify Account Data/StreamingHistory_music_0.json'));
  assert.ok(isHistoryFile('MyData/endsong_2.json'));
  assert.ok(!isHistoryFile('Spotify Account Data/Userdata.json'));
  assert.ok(!isHistoryFile('Spotify Account Data/Payments.json'));
  assert.ok(!isHistoryFile('Read Me First.pdf'));
});

test('demo data: years of plays, with no Spotify links', () => {
  const now = Date.parse('2026-12-15T00:00:00Z');
  const h = collect([demoRecords(now)]);
  assert.ok(h.t.length > 30000, `${h.t.length} plays`);
  assert.ok(h.t[0] >= now - 4 * 365 * 864e5 && h.t[h.t.length - 1] <= now + 864e5);
  assert.ok(h.items.every((i) => i.uri === ''));
  assert.ok(h.items.some((i) => i.kind === 'episode'));
});
