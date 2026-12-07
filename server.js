const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Only expose downloads for licences that permit redistribution and commercial use.
// Attribution is still required for CC BY / CC BY-SA tracks.
const ALLOWED_LICENSES = new Set(['cc0', 'publicdomain', 'by', 'by-sa']);
const GENRES = {
  Afrobeats: 'Afrobeats', Amapiano: 'Amapiano', Pop: 'Pop',
  'R&B': 'R&B', Gospel: 'Gospel', Dancehall: 'Dancehall',
  HipHop: 'Hip hop', Reggae: 'Reggae', Electronic: 'Electronic'
};

function allowedLicense(value) {
  return ALLOWED_LICENSES.has(String(value || '').toLowerCase());
}

function mapTrack(t) {
  const license = String(t.license || '').toLowerCase();
  const genres = Array.isArray(t.genres) ? t.genres : [];
  return {
    id: String(t.id),
    title: t.title || 'Untitled audio',
    artist: t.creator || 'Unknown creator',
    image: t.thumbnail || '',
    previewUrl: t.url || '',
    downloadAllowed: Boolean(t.url) && allowedLicense(license),
    license,
    licenseUrl: t.license_url || '',
    attribution: t.attribution || '',
    landingUrl: t.foreign_landing_url || '',
    duration: Math.round(Number(t.duration || 0) / 1000),
    genre: genres[0] || 'Independent',
    source: t.provider || t.source || 'Openverse'
  };
}

async function openverseAudioSearch(query) {
  const url = new URL('https://api.openverse.org/v1/audio/');
  url.search = new URLSearchParams({
    q: query,
    category: 'music',
    page_size: '24',
    mature: 'false',
    license: 'cc0,publicdomain,by,by-sa'
  }).toString();
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'AfroWave/1.0 (music discovery website)' }
  });
  if (!response.ok) throw new Error(`Openverse returned ${response.status}`);
  const data = await response.json();
  return (data.results || []).map(mapTrack).filter(t => t.previewUrl && t.downloadAllowed);
}

async function getOpenverseTrack(id) {
  const url = `https://api.openverse.org/v1/audio/${encodeURIComponent(id)}/`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'AfroWave/1.0 (music discovery website)' }
  });
  if (!response.ok) {
    if (response.status === 404) return null;
    throw new Error(`Openverse returned ${response.status}`);
  }
  return mapTrack(await response.json());
}

app.get('/api/health', (_req, res) => res.json({ ok: true, catalogue: 'Openverse', credentialsRequired: false }));

app.get('/api/tracks', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 180);
    const genre = String(req.query.genre || '').trim();
    const query = q || GENRES[genre] || 'independent music';
    const tracks = await openverseAudioSearch(query);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ tracks, total: tracks.length, catalogue: 'Openverse' });
  } catch (error) {
    console.error('Openverse search failed:', error.message);
    res.status(502).json({ error: 'AfroWave could not reach the music catalogue. Please try again shortly.' });
  }
});

app.get('/api/download/:id', async (req, res) => {
  const id = String(req.params.id);
  // Openverse audio IDs are UUIDs. Reject anything else before making a request.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).send('Invalid audio ID');
  }
  try {
    const track = await getOpenverseTrack(id);
    if (!track) return res.status(404).send('Track not found');
    if (!track.downloadAllowed) return res.status(403).send('This track is not available for free redistribution under the supported licences.');
    if (!track.previewUrl || !/^https:\/\//i.test(track.previewUrl)) return res.status(404).send('Audio file unavailable');
    return res.redirect(302, track.previewUrl);
  } catch (error) {
    console.error('Openverse download check failed:', error.message);
    return res.status(502).send('Download is temporarily unavailable.');
  }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, () => console.log(`AfroWave running on port ${PORT} (Openverse catalogue)`));
