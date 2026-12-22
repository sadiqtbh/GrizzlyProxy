// Isolated-world bridge: reads geoSpoof settings from chrome.storage.local
// and posts them to the MAIN world geo-spoof.js script.
(function () {
  function sendConfig(config) {
    window.dispatchEvent(
      new CustomEvent("ovpnix-geo-config", {
        detail: config || { enabled: false }
      })
    );
  }

  try {
    chrome.storage.local.get(["geoSpoof"], (res) => {
      sendConfig(res?.geoSpoof);
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.geoSpoof) {
        sendConfig(changes.geoSpoof.newValue);
      }
    });
  } catch (_) {
    // Ignore if extension context invalidated
  }
})();
