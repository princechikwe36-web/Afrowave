# AfroWave Global

AfroWave Global is a responsive music discovery website powered by the Audius public catalogue.

## Features
- Global Audius trending charts for this week, month, year and all time
- Genre-filtered trending discovery across supported catalogue genres
- Search by song, artist or genre
- In-page audio player and artwork
- Downloads only when the artist has enabled downloading
- Optional Audius API key through the `AUDIUS_API_KEY` environment variable

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000`.

## Deploy
Deploy this Node.js project to your existing Render service. Set the start command to `npm start`. `AUDIUS_API_KEY` is optional; if configured, keep it in the hosting provider's environment variables and never put it in the browser code or commit it to GitHub.

## Catalogue note
Trending charts and search results reflect music available through Audius, not every track released worldwide or every commercial streaming catalogue. Track availability, streaming and downloads depend on the source platform and artist settings.
