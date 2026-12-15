# Pocket Garden

A React, TypeScript and Vite progressive web app. Water a sunflower through five stages. Progress is stored in localStorage on the current device.

## Development

Run `npm ci` and then `npm run dev`. Run `npm run lint` to check the source.

## Offline preview and deployment

Run `npm run build` followed by `npm run preview`. Open the local URL online once so the service worker can cache the app. Switch offline and reload to test. The development server does not enable the service worker.

Serve the contents of `dist/` at the root of an HTTPS site. Supported browsers offer installation from the browser menu.
