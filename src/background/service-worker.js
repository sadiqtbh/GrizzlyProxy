// GrizzlyProxy background service worker by Yeasin Arafat Sadiq.
// Owns the proxy engine: chrome.proxy settings (fixed_servers / PAC),
// proxy auth, free-proxy feeds, WebRTC policy and the User-Agent rule.
import {
  COUNTRIES,
  DEFAULT_BYPASS_LIST,
  DEFAULT_FREE_PROXIES
} from "../data/proxies.js";
import {
  buildPacScript,
  isValidHost,
  normalizeHost,
  sanitizeBypassList,
  sanitizeProxy,
  sanitizeProxyList
} from "../lib/proxy-utils.js";

const UA_RULE_ID = 1001;
const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
// Feed/flag hosts must never be routed through a (possibly dead) proxy,
// otherwise the proxy list could never refresh while connected.
const INTERNAL_BYPASS = [
  "api.proxyscrape.com",
  "proxylist.geonode.com",
  "grizzlyproxy.ovpnix.xyz",
  "flagcdn.com"
];

let refreshInFlight = null;

// Initialize default state on install/update and fetch live proxies.
chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get([
    "freeProxies",
    "myProxies",
    "bypassList",
    "perTabRules",
    "userAgent",
    "webrtcProtection",
    "geoSpoof",
    "autoRestore"
  ]);

  const defaults = {};
  if (!Array.isArray(existing.freeProxies) || existing.freeProxies.length === 0) {
    defaults.freeProxies = sanitizeProxyList(DEFAULT_FREE_PROXIES);
  }
  if (!Array.isArray(existing.myProxies)) defaults.myProxies = [];
  if (!Array.isArray(existing.bypassList)) defaults.bypassList = DEFAULT_BYPASS_LIST;
  if (!existing.perTabRules || typeof existing.perTabRules !== "object") {
    defaults.perTabRules = {};
  }
  if (!existing.userAgent) defaults.userAgent = { enabled: false, value: "" };
  if (existing.webrtcProtection === undefined) defaults.webrtcProtection = true;
  if (!existing.geoSpoof) {
    defaults.geoSpoof = { enabled: false, matchProxy: true, lat: 37.0902, lng: -95.7129 };
  }
  if (existing.autoRestore === undefined) defaults.autoRestore = true;

  if (Object.keys(defaults).length > 0) {
    await chrome.storage.local.set(defaults);
  }

  await syncPrivacyAndHeaders();
  await applyEffectiveProxy();
  await refreshFreeProxies();
});

// Restore proxy & settings on browser startup.
chrome.runtime.onStartup.addListener(async () => {
  await syncPrivacyAndHeaders();
  const { autoRestore, activeProxy } = await chrome.storage.local.get([
    "autoRestore",
    "activeProxy"
  ]);
  if (autoRestore && activeProxy) {
    // Re-apply without the verification fetch: a slow proxy must not hold
    // up browser startup, and onProxyError will flag a dead one.
    await applyEffectiveProxy();
  } else {
    if (!autoRestore && activeProxy) {
      await chrome.storage.local.set({ activeProxy: null });
    }
    await applyEffectiveProxy();
  }
  await refreshFreeProxies();
});

// Track proxy connection errors so UI can alert the user.
if (chrome.proxy?.onProxyError) {
  chrome.proxy.onProxyError.addListener(async (details) => {
    const { activeProxy } = await chrome.storage.local.get(["activeProxy"]);
    if (activeProxy) {
      await chrome.storage.local.set({
        proxyError: details?.error || "ERR_PROXY_CONNECTION_FAILED"
      });
      await chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
    }
  });
}

// Keyboard shortcuts: toggle last proxy, open dashboard.
if (chrome.commands?.onCommand) {
  chrome.commands.onCommand.addListener(async (command) => {
    if (command === "toggle-proxy") {
      const { activeProxy, lastProxy } = await chrome.storage.local.get([
        "activeProxy",
        "lastProxy"
      ]);
      if (activeProxy) {
        await disconnectProxy();
      } else if (lastProxy) {
        await connectProxy(lastProxy);
      }
    } else if (command === "open-dashboard") {
      await chrome.tabs.create({
        url: chrome.runtime.getURL("src/dashboard/dashboard.html")
      });
    }
  });
}

async function syncPrivacyAndHeaders() {
  const { webrtcProtection, userAgent } = await chrome.storage.local.get([
    "webrtcProtection",
    "userAgent"
  ]);
  await applyWebRTC(Boolean(webrtcProtection));
  await applyUserAgent(userAgent);
}

async function applyWebRTC(enabled) {
  const policy = chrome.privacy?.network?.webRTCIPHandlingPolicy;
  if (!policy) return;
  try {
    if (enabled) {
      await policy.set({ value: "disable_non_proxied_udp" });
    } else {
      // Release our override instead of forcing "default" over whatever
      // the user or another extension had configured.
      await policy.clear({});
    }
  } catch (err) {
    console.warn("WebRTC policy error:", err);
  }
}

async function applyUserAgent(uaConfig) {
  try {
    const value =
      uaConfig?.enabled && typeof uaConfig?.value === "string"
        ? uaConfig.value.replace(/[\r\n]/g, "").trim().slice(0, 512)
        : "";
    const update = { removeRuleIds: [UA_RULE_ID] };
    if (value) {
      update.addRules = [
        {
          id: UA_RULE_ID,
          priority: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [{ header: "User-Agent", operation: "set", value }]
          },
          condition: {
            urlFilter: "*",
            resourceTypes: [
              "main_frame",
              "sub_frame",
              "stylesheet",
              "script",
              "image",
              "font",
              "object",
              "xmlhttprequest",
              "ping",
              "media",
              "websocket",
              "other"
            ]
          }
        }
      ];
    }
    // One atomic update: no window where the old rule is gone and the new
    // one is not yet installed.
    await chrome.declarativeNetRequest.updateDynamicRules(update);
  } catch (err) {
    console.warn("User-Agent rule error:", err);
  }
}

async function updateBadge(activeProxy, perTabRules = {}) {
  const tabRuleCount = Object.keys(perTabRules || {}).length;
  try {
    if (activeProxy) {
      const label = activeProxy.country || "ON";
      await chrome.action.setBadgeText({ text: label.slice(0, 4) });
      await chrome.action.setBadgeBackgroundColor({ color: "#1a73e8" });
      await chrome.action.setTitle({
        title: `GrizzlyProxy — connected ${activeProxy.host}:${activeProxy.port} (${activeProxy.protocol})`
      });
    } else if (tabRuleCount > 0) {
      await chrome.action.setBadgeText({ text: `T:${tabRuleCount}` });
      await chrome.action.setBadgeBackgroundColor({ color: "#16a34a" });
      await chrome.action.setTitle({
        title: `GrizzlyProxy — ${tabRuleCount} domain rule${tabRuleCount === 1 ? "" : "s"} active`
      });
    } else {
      await chrome.action.setBadgeText({ text: "" });
      await chrome.action.setTitle({ title: "GrizzlyProxy" });
    }
  } catch (_) {
    // Badge is cosmetic; never let it break proxy application.
  }
}

// Reads stored state, sanitizes it, and applies the effective proxy config.
// Returns { levelOfControl, warning } so callers/UI can tell the user when
// another extension or policy owns the proxy setting and our set() would
// silently not take effect.
async function applyEffectiveProxy() {
  const stored = await chrome.storage.local.get([
    "activeProxy",
    "perTabRules",
    "bypassList"
  ]);

  const activeProxy = stored.activeProxy ? sanitizeProxy(stored.activeProxy) : null;
  if (stored.activeProxy && !activeProxy) {
    await chrome.storage.local.set({ activeProxy: null });
  }

  const tabRules = {};
  for (const [host, proxy] of Object.entries(stored.perTabRules || {})) {
    const cleanHost = normalizeHost(host);
    const cleanProxy = sanitizeProxy(proxy);
    if (isValidHost(cleanHost) && cleanProxy) tabRules[cleanHost] = cleanProxy;
  }

  const baseBypass = Array.isArray(stored.bypassList)
    ? sanitizeBypassList(stored.bypassList)
    : DEFAULT_BYPASS_LIST;
  const mergedBypass = Array.from(new Set([...baseBypass, ...INTERNAL_BYPASS]));
  const hasTabRules = Object.keys(tabRules).length > 0;

  if (hasTabRules) {
    const pacData = buildPacScript(tabRules, activeProxy, mergedBypass);
    await chrome.proxy.settings.set({
      value: { mode: "pac_script", pacScript: { data: pacData } },
      scope: "regular"
    });
  } else if (activeProxy) {
    const schemeMap = { HTTP: "http", HTTPS: "https", SOCKS4: "socks4", SOCKS5: "socks5" };
    await chrome.proxy.settings.set({
      value: {
        mode: "fixed_servers",
        rules: {
          singleProxy: {
            scheme: schemeMap[activeProxy.protocol] || "http",
            host: activeProxy.host,
            port: activeProxy.port
          },
          bypassList: mergedBypass
        }
      },
      scope: "regular"
    });
  } else {
    // Release our override so Chrome falls back to the system proxy /
    // default instead of forcing direct mode over the user's setup.
    await chrome.proxy.settings.clear({ scope: "regular" });
  }

  let levelOfControl = null;
  let warning = null;
  try {
    const current = await chrome.proxy.settings.get({ incognito: false });
    levelOfControl = current?.levelOfControl || null;
    if (levelOfControl === "controlled_by_other_extensions") {
      warning =
        "Another extension controls Chrome's proxy settings, so GrizzlyProxy cannot apply its proxy. Disable the other proxy/VPN extension and try again.";
    } else if (levelOfControl === "not_controllable") {
      warning =
        "Chrome's proxy settings are locked by policy, so GrizzlyProxy cannot apply its proxy.";
    }
  } catch (_) {
    // Older Chromium without levelOfControl: assume controllable.
  }

  await chrome.storage.local.set({
    proxyControl: { levelOfControl, warning, checkedAt: Date.now() }
  });
  await updateBadge(activeProxy, tabRules);
  return { levelOfControl, warning };
}

async function connectProxy(rawProxy) {
  const proxy = sanitizeProxy(rawProxy);
  if (!proxy) {
    return { ok: false, error: "Invalid proxy host, port or protocol." };
  }

  const { geoSpoof, activeProxy: previousRaw } = await chrome.storage.local.get([
    "geoSpoof",
    "activeProxy"
  ]);
  const previous = previousRaw ? sanitizeProxy(previousRaw) : null;

  // Match GPS coordinates if enabled.
  if (geoSpoof?.enabled && geoSpoof?.matchProxy) {
    if (proxy.lat != null && proxy.lng != null) {
      await chrome.storage.local.set({
        geoSpoof: { ...geoSpoof, lat: Number(proxy.lat), lng: Number(proxy.lng) }
      });
    } else if (proxy.country && COUNTRIES[proxy.country]) {
      const coords = COUNTRIES[proxy.country];
      await chrome.storage.local.set({
        geoSpoof: { ...geoSpoof, lat: coords.lat, lng: coords.lng }
      });
    }
  }

  await chrome.storage.local.set({ activeProxy: proxy, lastProxy: proxy, proxyError: null });
  const control = await applyEffectiveProxy();

  if (control.warning) {
    // Our setting is not the effective one; do not claim "Connected".
    await chrome.storage.local.set({
      activeProxy: previous,
      proxyError: control.warning
    });
    await applyEffectiveProxy();
    return { ok: false, error: control.warning, httpsOk: false, rolledBack: true };
  }

  // Verify real HTTPS tunneling through the newly connected proxy.
  // Chrome applies proxy settings asynchronously, so a fetch issued in the
  // same tick can still go direct and fail; retry a few times before
  // declaring the proxy dead.
  let httpsOk = false;
  let verifyError = null;
  for (let attempt = 0; attempt < 3 && !httpsOk; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    try {
      const testRes = await fetch("https://api.ipify.org?format=json", {
        signal: AbortSignal.timeout(4000)
      });
      if (testRes.ok) {
        httpsOk = true;
        verifyError = null;
      } else {
        verifyError = `Proxy test failed (HTTP ${testRes.status})`;
      }
    } catch (err) {
      verifyError =
        "Proxy timed out or intercepted HTTPS. It was disconnected so your browsing keeps working — try another server.";
    }
  }

  if (!httpsOk) {
    // Roll back instead of leaving the whole browser pointed at a dead
    // or intercepting proxy.
    await chrome.storage.local.set({ activeProxy: previous, proxyError: verifyError });
    await applyEffectiveProxy();
    return { ok: false, activeProxy: previous, httpsOk, proxyError: verifyError, rolledBack: true };
  }

  return { ok: true, activeProxy: proxy, httpsOk, proxyError: null };
}

async function disconnectProxy() {
  await chrome.storage.local.set({ activeProxy: null, proxyError: null });
  const control = await applyEffectiveProxy();
  return { ok: true, warning: control.warning };
}

// Answer proxy auth challenges ONLY for proxies GrizzlyProxy itself set
// (global or per-domain) and only when the challenger host:port matches.
// Answering every challenge would hand the saved credentials to any proxy
// that asks, including one set by another extension or a hostile network.
chrome.webRequest.onAuthRequired.addListener(
  (details, callback) => {
    if (!details.isProxy || !details.challenger) {
      callback({});
      return;
    }
    chrome.storage.local.get(["activeProxy", "perTabRules"], (res) => {
      const candidates = [
        res?.activeProxy,
        ...Object.values(res?.perTabRules || {})
      ]
        .map((p) => sanitizeProxy(p))
        .filter((p) => p && p.username && p.password);
      const challengerHost = normalizeHost(details.challenger.host || "");
      const match = candidates.find(
        (p) => p.host === challengerHost && p.port === Number(details.challenger.port)
      );
      if (match) {
        callback({
          authCredentials: { username: match.username, password: match.password }
        });
      } else {
        callback({});
      }
    });
  },
  { urls: ["<all_urls>"] },
  ["asyncBlocking"]
);

// Fetch live, recently-checked public proxies. Feed data is untrusted:
// every entry is sanitized before it is stored or rendered.
function refreshFreeProxies() {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    let fetched = [];

    // 1. GrizzlyProxy's own proxy feed, if available.
    try {
      const res = await fetch("https://grizzlyproxy.ovpnix.xyz/proxies.json", {
        signal: AbortSignal.timeout(3500)
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) fetched = sanitizeProxyList(data);
      }
    } catch (_) {
      // Continue to live public proxy feeds.
    }

    // 2. ProxyScrape v4 live API (alive proxies with uptime/latency/geo).
    if (fetched.length === 0) {
      try {
        const res = await fetch(
          "https://api.proxyscrape.com/v4/free-proxy-list/get?request=display_proxies&proxy_format=protocolipport&format=json&timeout=3500",
          { signal: AbortSignal.timeout(8000) }
        );
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.proxies)) {
            fetched = sanitizeProxyList(
              json.proxies
                .filter(
                  (item) =>
                    item.alive &&
                    item.ip &&
                    item.port &&
                    (item.ssl === true ||
                      item.protocol === "socks5" ||
                      item.protocol === "socks4")
                )
                .map((item, idx) => {
                  const cc = String(item.ip_data?.countryCode || "XX").toUpperCase();
                  return {
                    id: `ps-${cc}-${idx}-${item.ip}`,
                    country: cc,
                    city:
                      item.ip_data?.city ||
                      item.ip_data?.country ||
                      COUNTRIES[cc]?.name ||
                      cc,
                    host: item.ip,
                    port: Number(item.port),
                    protocol: String(item.protocol || "http").toUpperCase(),
                    sslVerified: item.ssl === true,
                    latency: item.timeout ? Math.round(item.timeout) : null,
                    uptime: item.uptime ? Math.round(item.uptime) : null,
                    lat: item.ip_data?.lat ?? null,
                    lng: item.ip_data?.lon ?? null
                  };
                })
            );
          }
        }
      } catch (_) {
        // Fall back to GeoNode.
      }
    }

    // 3. GeoNode fallback.
    if (fetched.length === 0) {
      try {
        const res = await fetch(
          "https://proxylist.geonode.com/api/proxy-list?limit=200&page=1&sort_by=lastChecked&sort_type=desc",
          { signal: AbortSignal.timeout(8000) }
        );
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.data)) {
            fetched = sanitizeProxyList(
              json.data
                .filter((item) => item.ip && item.port && item.country)
                .map((item, idx) => ({
                  id: `gn-${item.country}-${idx}-${item.ip}`,
                  country: String(item.country).toUpperCase(),
                  city:
                    item.city ||
                    COUNTRIES[String(item.country).toUpperCase()]?.name ||
                    item.country,
                  host: item.ip,
                  port: Number(item.port),
                  protocol: String(item.protocols?.[0] || "HTTP").toUpperCase(),
                  latency: item.latency ? Math.round(item.latency) : null,
                  uptime: item.upTime ? Math.round(item.upTime) : null,
                  lat: item.lat ?? null,
                  lng: item.lng ?? null
                }))
            );
          }
        }
      } catch (_) {
        // Keep the existing list if offline.
      }
    }

    await chrome.storage.local.set({ lastRefreshAttempt: Date.now() });

    if (fetched.length > 0) {
      const deduped = sanitizeProxyList(fetched).sort((a, b) => {
        const upDiff = (b.uptime ?? 0) - (a.uptime ?? 0);
        if (upDiff !== 0) return upDiff;
        return (a.latency ?? 9999) - (b.latency ?? 9999);
      });
      await chrome.storage.local.set({
        freeProxies: deduped,
        lastUpdated: Date.now()
      });
      return { ok: true, count: deduped.length, proxies: deduped };
    }

    const { freeProxies } = await chrome.storage.local.get(["freeProxies"]);
    const existing = sanitizeProxyList(freeProxies || []);
    return { ok: false, count: existing.length, proxies: existing };
  })();
  refreshInFlight.finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

// Message router for popup & dashboard.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case "CONNECT_PROXY":
          sendResponse(await connectProxy(message.proxy));
          break;
        case "DISCONNECT_PROXY":
          sendResponse(await disconnectProxy());
          break;
        case "UPDATE_BYPASS_LIST": {
          const bypassList = sanitizeBypassList(message.bypassList || []);
          await chrome.storage.local.set({ bypassList });
          const control = await applyEffectiveProxy();
          sendResponse({ ok: true, bypassList, warning: control.warning });
          break;
        }
        case "SET_PER_TAB_RULE": {
          const { perTabRules } = await chrome.storage.local.get(["perTabRules"]);
          const next = { ...(perTabRules || {}) };
          const host = normalizeHost(message.host || "");
          if (!isValidHost(host)) {
            sendResponse({ ok: false, error: "Invalid hostname." });
            break;
          }
          if (message.proxy) {
            const proxy = sanitizeProxy(message.proxy);
            if (!proxy) {
              sendResponse({ ok: false, error: "Invalid proxy." });
              break;
            }
            next[host] = proxy;
          } else {
            delete next[host];
          }
          await chrome.storage.local.set({ perTabRules: next });
          const control = await applyEffectiveProxy();
          sendResponse({ ok: true, perTabRules: next, warning: control.warning });
          break;
        }
        case "CLEAR_PER_TAB_RULES": {
          await chrome.storage.local.set({ perTabRules: {} });
          const control = await applyEffectiveProxy();
          sendResponse({ ok: true, warning: control.warning });
          break;
        }
        case "UPDATE_WEBRTC":
          await chrome.storage.local.set({ webrtcProtection: Boolean(message.enabled) });
          await applyWebRTC(Boolean(message.enabled));
          sendResponse({ ok: true });
          break;
        case "UPDATE_USER_AGENT": {
          const userAgent = {
            enabled: Boolean(message.userAgent?.enabled),
            value: String(message.userAgent?.value || "")
              .replace(/[\r\n]/g, "")
              .trim()
              .slice(0, 512)
          };
          await chrome.storage.local.set({ userAgent });
          await applyUserAgent(userAgent);
          sendResponse({ ok: true });
          break;
        }
        case "REAPPLY_SETTINGS": {
          await syncPrivacyAndHeaders();
          const control = await applyEffectiveProxy();
          sendResponse({ ok: true, warning: control.warning });
          break;
        }
        case "REFRESH_FREE_PROXIES":
          sendResponse(await refreshFreeProxies());
          break;
        case "ENSURE_FRESH_PROXIES": {
          const { lastUpdated, lastRefreshAttempt, freeProxies } =
            await chrome.storage.local.get([
              "lastUpdated",
              "lastRefreshAttempt",
              "freeProxies"
            ]);
          const list = sanitizeProxyList(freeProxies || []);
          const lastTry = Math.max(lastUpdated || 0, lastRefreshAttempt || 0);
          const isStale = !lastTry || Date.now() - lastTry > REFRESH_INTERVAL_MS;
          if (isStale || list.length === 0) {
            sendResponse(await refreshFreeProxies());
          } else {
            sendResponse({ ok: true, count: list.length, proxies: list });
          }
          break;
        }
        default:
          sendResponse({ ok: false, error: "Unknown message type" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || String(err) });
    }
  })();
  return true;
});
