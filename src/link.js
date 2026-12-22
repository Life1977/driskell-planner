const HOSTS = ['outlook.office365.com', 'outlook.office.com', 'outlook.live.com', 'outlook.cloud.microsoft'];

// The published calendar's download address, or null when it is not one.
export function calendarLink(text) {
  try {
    const url = new URL(text.trim().replace(/^webcals?:/i, 'https:'));
    return url.protocol === 'https:' && HOSTS.includes(url.hostname) && url.pathname.toLowerCase().endsWith('.ics') ? url.href : null;
  } catch {
    return null;
  }
}
