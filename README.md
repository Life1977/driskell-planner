# Driskell Planner for Outlook

Outlook add-in port of the Mac planner. The hosted files contain no plan data: the plan is saved, compressed, in the add-in's storage inside the user's mailbox, with a copy in the local browser cache. Outlook events and the published calendar link stay only in the local browser storage.

- `src/app.jsx` planner window (from the Mac app; without its Google Calendar link)
- `src/bridge.js` planner window to side panel messages, in-page dialogs
- `src/taskpane.js`, `src/mailbox.js`, `src/codec.js` side panel, mailbox storage, compression
- `src/ics.js`, `src/calendar.jsx`, `src/link.js` published calendar file (.ics), Outlook row, event windows
- `src/year.jsx` year view
- `npm install`, then `./build.sh https://host/path` writes `dist/`. Host `dist/`, then install `dist/manifest.xml` in Outlook.

Keep the manifest `<Id>` unchanged between versions.
