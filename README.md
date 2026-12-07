# AfroWave

AfroWave is a responsive dark-purple music discovery website. Its Node.js/Express backend searches the Openverse audio API. Openverse offers anonymous API access for ordinary usage, so this starter does not require a developer key.

## Run locally

1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env` (no API key is needed for ordinary anonymous API use).
3. Run `npm install`.
4. Run `npm start` and open `http://localhost:3000`.

## Deploy on Render

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- No catalogue API environment variable is required.

## Catalogue and licensing safeguards

- Search uses `https://api.openverse.org/v1/audio/` and asks for music-category results.
- The website only displays a download control for tracks with a direct media URL and one of these licences: CC0, Public Domain, CC BY, or CC BY-SA.
- CC BY and CC BY-SA tracks require attribution. AfroWave displays the licence link; retain creator and licence attribution when sharing a track.
- Each track remains subject to its own licence and the upstream provider's terms. Check the original work page and licence before reusing music, especially in monetized or commercial projects.
- The download endpoint fetches the track's current Openverse detail record and checks the licence again before redirecting to the original media URL. It does not rehost the audio.

## Important limitations

Openverse is an index of openly licensed media, not a complete mainstream streaming catalogue. Search results and availability depend on the source providers and may not include every current Afrobeats, Amapiano, Pop, or chart release. Openverse applies API rate limits; do not scrape it or bulk-download its catalogue.

Official API: https://api.openverse.org/v1/
API documentation: https://docs.openverse.org/
