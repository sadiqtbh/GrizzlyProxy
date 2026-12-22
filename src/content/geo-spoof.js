// MAIN-world geolocation override for GPS location spoofing.
// Config arrives from the isolated-world bridge (geo-bridge.js) via a
// CustomEvent. Note: any page script can dispatch the same event, so this
// only spoofs for the user's own browsing; it is not a security boundary.
(function () {
  let geoConfig = { enabled: false, lat: 37.0902, lng: -95.7129 };
  let configLoaded = false;
  const pendingCallbacks = [];
  const watches = new Map();
  let nextWatchId = 1;

  function isValidConfig(detail) {
    return (
      detail &&
      typeof detail === "object" &&
      Number.isFinite(Number(detail.lat)) &&
      Number(detail.lat) >= -90 &&
      Number(detail.lat) <= 90 &&
      Number.isFinite(Number(detail.lng)) &&
      Number(detail.lng) >= -180 &&
      Number(detail.lng) <= 180
    );
  }

  window.addEventListener("ovpnix-geo-config", (e) => {
    if (isValidConfig(e.detail)) {
      geoConfig = {
        enabled: e.detail.enabled === true,
        lat: Number(e.detail.lat),
        lng: Number(e.detail.lng)
      };
    } else if (e.detail && e.detail.enabled === false) {
      geoConfig = { ...geoConfig, enabled: false };
    }
    configLoaded = true;
    while (pendingCallbacks.length > 0) {
      pendingCallbacks.shift()();
    }
  });

  if (!navigator.geolocation) return;

  const origGetCurrentPosition = navigator.geolocation.getCurrentPosition.bind(
    navigator.geolocation
  );
  const origWatchPosition = navigator.geolocation.watchPosition.bind(navigator.geolocation);
  const origClearWatch = navigator.geolocation.clearWatch.bind(navigator.geolocation);

  function buildSpoofedPosition() {
    const jitterLat = (Math.random() - 0.5) * 0.004;
    const jitterLng = (Math.random() - 0.5) * 0.004;
    return {
      coords: {
        latitude: Number(geoConfig.lat) + jitterLat,
        longitude: Number(geoConfig.lng) + jitterLng,
        altitude: null,
        accuracy: 25,
        altitudeAccuracy: null,
        heading: null,
        speed: null
      },
      timestamp: Date.now()
    };
  }

  function withConfig(cb) {
    if (configLoaded) {
      cb();
      return;
    }
    pendingCallbacks.push(cb);
    // The bridge reads chrome.storage at document_start; give it a real
    // chance to answer before falling back to the genuine position,
    // otherwise the real location leaks on slow pages.
    setTimeout(() => {
      if (!configLoaded) {
        configLoaded = true;
        while (pendingCallbacks.length > 0) {
          pendingCallbacks.shift()();
        }
      }
    }, 300);
  }

  navigator.geolocation.getCurrentPosition = function (success, error, options) {
    withConfig(() => {
      if (geoConfig.enabled) {
        if (typeof success === "function") success(buildSpoofedPosition());
      } else {
        origGetCurrentPosition(success, error, options);
      }
    });
  };

  navigator.geolocation.watchPosition = function (success, error, options) {
    const watchId = nextWatchId++;
    const entry = { nativeId: null, timer: null, cancelled: false };
    watches.set(watchId, entry);
    withConfig(() => {
      if (entry.cancelled) return;
      if (geoConfig.enabled) {
        if (typeof success === "function") {
          success(buildSpoofedPosition());
          entry.timer = setInterval(() => {
            if (!entry.cancelled && geoConfig.enabled) {
              success(buildSpoofedPosition());
            }
          }, 5000);
        }
      } else {
        entry.nativeId = origWatchPosition(success, error, options);
      }
    });
    return watchId;
  };

  navigator.geolocation.clearWatch = function (watchId) {
    const entry = watches.get(watchId);
    if (entry) {
      entry.cancelled = true;
      if (entry.timer) clearInterval(entry.timer);
      if (entry.nativeId != null) origClearWatch(entry.nativeId);
      watches.delete(watchId);
      return;
    }
    origClearWatch(watchId);
  };
})();
