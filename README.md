# Driskell Planner for Outlook

Outlook add-in port of the Mac planner. The hosted files contain no plan data: the plan is saved, compressed, in the add-in's storage inside the user's mailbox, with a copy in the local browser cache.

- `src/app.jsx` planner window (from the Mac app; Google Calendar removed for now)
- `src/bridge.js` planner window to side panel messages, in-page dialogs
- `src/taskpane.js`, `src/mailbox.js`, `src/codec.js` side panel, mailbox storage, compression
- `npm install`, then `./build.sh https://host/path` writes `dist/`. Host `dist/`, then install `dist/manifest.xml` in Outlook.

Keep the manifest `<Id>` unchanged between versions.
