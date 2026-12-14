// Runs in the background (a Manifest V3 "service worker").
// Its only job: open the side panel when you click the extension's toolbar icon.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error(err));
