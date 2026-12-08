const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const AUDIUS_API = 'https://api.audius.co/v1';

app.use(express.static(path.join(__dirname, 'public')));

const GENRES = {
  Afrobeats: 'Afrobeats', Amapiano: 'Amapiano', Pop: 'Pop',
  'R&B': 'R&B', Gospel: 'Gospel', Dancehall: 'Dancehall',
  HipHop: 'Hip-Hop', Reggae: 'Reggae', Electronic: 'Electronic',
  Rock: 'Rock', Latin: 'Latin', 'K-Pop': 'K-Pop'
};

async function audiusRequest(endpoint, params = {}) {
  const url = new URL(`${AUDIUS_API}${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  url.searchParams.set('app_name', 'AfroWave');
  const headers = { Accept: 'application/json' };
  if (process.env.AUDIUS_API_KEY) headers['x-api-key'] = process.env.AUDIUS_API_KEY;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Audius returned ${response.status}`);
  return response.json();
}

function mapTrack(track) {
  const artwork = track.artwork || {};
  const user = track.user || {};
  const downloadable = track.is_downloadable === true || track.isDownloadable === true || track.downloadable === true;
  return {
    id: String(track.id),
    title: track.title || 'Untitled track',
    artist: user.name || user.handle || track.artist_name || 'Audius artist',
    image: artwork['480x480'] || artwork['150x150'] || artwork['1000x1000'] || '',
    previewUrl: `/api/stream/${encodeURIComponent(track.id)}`,
    downloadAllowed: downloadable,
    duration: Number(track.duration || 0),
    genre: track.genre || 'Independent',
    source: 'Audius',
    landingUrl: track.permalink ? `https://audius.co${track.permalink}` : 'https://audius.co/'
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, catalogue: 'Audius', credentialsRequired: false });
});

app.get('/api/trending', async (req, res) => {
  try {
    const time = ['week', 'month', 'year', 'allTime'].includes(String(req.query.time || 'week'))
      ? String(req.query.time || 'week') : 'week';
    const genre = String(req.query.genre || '').trim().slice(0, 60);
    const payload = await audiusRequest('/tracks/trending', { time, genre, limit: 24, offset: 0 });
    const tracks = (Array.isArray(payload.data) ? payload.data : [])
      .filter(track => track && track.isStreamable !== false)
      .map(mapTrack);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ tracks, total: tracks.length, catalogue: 'Audius', time, genre: genre || 'All genres' });
  } catch (error) {
    console.error('Audius trending failed:', error.message);
    res.status(502).json({ error: 'AfroWave could not load trending music right now. Please try again shortly.' });
  }
});

app.get('/api/tracks', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 160);
    const genre = String(req.query.genre || '').trim();
    const query = q || GENRES[genre] || 'Afrobeats';
    const payload = await audiusRequest('/tracks/search', { query, limit: 24, offset: 0 });
    const tracks = (Array.isArray(payload.data) ? payload.data : [])
      .filter(track => track && track.isStreamable !== false)
      .map(mapTrack);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ tracks, total: tracks.length, catalogue: 'Audius' });
  } catch (error) {
    console.error('Audius search failed:', error.message);
    res.status(502).json({ error: 'AfroWave could not reach Audius right now. Please try again shortly.' });
  }
});

app.get('/api/stream/:id', async (req, res) => {
  const id = String(req.params.id);
  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(id)) return res.status(400).send('Invalid track ID');
  try {
    const url = new URL(`${AUDIUS_API}/tracks/${encodeURIComponent(id)}/stream`);
    url.searchParams.set('app_name', 'AfroWave');
    const headers = {};
    if (process.env.AUDIUS_API_KEY) headers['x-api-key'] = process.env.AUDIUS_API_KEY;
    const upstream = await fetch(url, { headers, redirect: 'follow' });
    if (!upstream.ok || !upstream.body) return res.status(upstream.status || 502).send('Track stream unavailable.');
    res.set('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
    res.set('Cache-Control', 'no-store');
    require('stream').Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    console.error('Audius stream failed:', error.message);
    if (!res.headersSent) res.status(502).send('Track stream temporarily unavailable.');
  }
});

// Downloads are exposed only when Audius marks the track as downloadable.
app.get('/api/download/:id', async (req, res) => {
  const id = String(req.params.id);
  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(id)) return res.status(400).send('Invalid track ID');
  try {
    const payload = await audiusRequest(`/tracks/${encodeURIComponent(id)}`);
    const track = Array.isArray(payload.data) ? payload.data[0] : payload.data;
    if (!track) return res.status(404).send('Track not found');
    const downloadable = track.is_downloadable === true || track.isDownloadable === true || track.downloadable === true;
    if (!downloadable) return res.status(403).send('The artist has not enabled downloads for this track.');
    const url = new URL(`${AUDIUS_API}/tracks/${encodeURIComponent(id)}/download`);
    url.searchParams.set('app_name', 'AfroWave');
    const headers = {};
    if (process.env.AUDIUS_API_KEY) headers['x-api-key'] = process.env.AUDIUS_API_KEY;
    const upstream = await fetch(url, { headers, redirect: 'follow' });
    if (!upstream.ok || !upstream.body) return res.status(upstream.status || 502).send('Download temporarily unavailable.');
    const safeTitle = String(track.title || 'AfroWave-track').replace(/[^a-z0-9 _-]/gi, '').trim().slice(0, 90) || 'AfroWave-track';
    res.set('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
    res.set('Content-Disposition', upstream.headers.get('content-disposition') || `attachment; filename="${safeTitle}.mp3"`);
    res.set('Cache-Control', 'no-store');
    require('stream').Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    console.error('Audius download failed:', error.message);
    if (!res.headersSent) res.status(502).send('Download temporarily unavailable.');
  }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, () => console.log(`AfroWave running on port ${PORT} (Audius catalogue)`));
