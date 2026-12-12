<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/e6677c54-9ccc-439a-b9f9-78d54589079c

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Django backend URL

The browser app reads `VITE_NETGUARD_API_URL`; the Express server reads
`NETGUARD_DJANGO_URL`.

- Local development: set both values in `.env.local` to `http://localhost:8000`.
- Production: set both values in `.env.production` to
  `https://costeaud.alwaysdata.net`, build with `npm run build`, then start the
  server with `NODE_ENV=production npm start`.

Vite embeds `VITE_NETGUARD_API_URL` at build time, so rebuild after changing
the production URL. Do not commit `.env.local` or `.env.production`.
