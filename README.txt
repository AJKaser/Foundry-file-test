PROJECT FOUNDRY — HOSTED EDITION 0.2

CONTENTS
- index.html: the application
- manifest.webmanifest: installable web app metadata
- sw.js: offline app shell cache
- icon.svg: app icon

HOSTING NOTES
This is a static website. It can be hosted on a free HTTPS static host such as GitHub Pages.
The app stores project data in IndexedDB in the user's browser on that device and site origin.
Project contents are NOT uploaded to the host. This is not cloud sync and is not a substitute for exported backups.

MIGRATION
Before switching away from the old HTML Online version, use EXPORT ALL BACKUP there and save the JSON file in the iPhone Files app. After opening the hosted Foundry site, choose IMPORT BACKUP and select that JSON file.

PWA / OFFLINE
The service worker caches the app shell after its first successful visit on HTTPS. Project data remains in IndexedDB. iOS Safari can add the site to the Home Screen using Share > Add to Home Screen.
