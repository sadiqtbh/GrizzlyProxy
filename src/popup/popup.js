import { COUNTRIES, getFlagEmoji, getFlagHtml } from "../data/proxies.js";
import { escapeHtml } from "../lib/proxy-utils.js";

const openDashboardBtn = document.getElementById("openDashboardBtn");
const statusPill = document.getElementById("statusPill");
const statusText = document.getElementById("statusText");
const activeProtocol = document.getElementById("activeProtocol");
const activeLocation = document.getElementById("activeLocation");
const activeHost = document.getElementById("activeHost");
const disconnectBtn = document.getElementById("disconnectBtn");
const countryFilter = document.getElementById("countryFilter");
const refreshBtn = document.getElementById("refreshBtn");
const proxyListEl = document.getElementById("proxyList");
const webrtcToggle = document.getElementById("webrtcToggle");
const geoToggle = document.getElementById("geoToggle");
const perTabHostLabel = document.getElementById("perTabHostLabel");
const perTabSelect = document.getElementById("perTabSelect");
const proxySearch = document.getElementById("proxySearch");
const controlWarning = document.getElementById("controlWarning");

let freeProxies = [];
let myProxies = [];
let activeProxy = null;
let perTabRules = {};
let currentTabHost = "";

openDashboardBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("src/dashboard/dashboard.html") });
  window.close();
});

disconnectBtn.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "DISCONNECT_PROXY" });
  activeProxy = null;
  renderStatus();
  renderProxies();
});

countryFilter.addEventListener("change", renderProxies);
proxySearch.addEventListener("input", renderProxies);

refreshBtn.addEventListener("click", async () => {
  refreshBtn.disabled = true;
  refreshBtn.textContent = "…";
  const res = await chrome.runtime.sendMessage({ type: "REFRESH_FREE_PROXIES" });
  if (res?.ok && res.proxies) {
    freeProxies = res.proxies;
    populateCountries();
    renderProxies();
  }
  refreshBtn.disabled = false;
  refreshBtn.textContent = "↻";
});

webrtcToggle.addEventListener("change", async () => {
  await chrome.runtime.sendMessage({
    type: "UPDATE_WEBRTC",
    enabled: webrtcToggle.checked
  });
});

geoToggle.addEventListener("change", async () => {
  const { geoSpoof } = await chrome.storage.local.get(["geoSpoof"]);
  await chrome.storage.local.set({
    geoSpoof: {
      ...(geoSpoof || { matchProxy: true, lat: 37.0902, lng: -95.7129 }),
      enabled: geoToggle.checked
    }
  });
});

function renderStatus() {
  if (activeProxy) {
    statusPill.classList.add("connected");
    statusText.textContent = "Connected";
    activeProtocol.textContent = (activeProxy.protocol || "HTTP").toUpperCase();
    const flagHtml = getFlagHtml(activeProxy.country, 18);
    const countryName = COUNTRIES[activeProxy.country]?.name || activeProxy.country || "Custom";
    activeLocation.innerHTML = `${flagHtml} <span>${escapeHtml(activeProxy.city || countryName)}</span>`;
    activeHost.textContent = `${activeProxy.host}:${activeProxy.port}`;
    disconnectBtn.classList.remove("hidden");
  } else {
    statusPill.classList.remove("connected");
    statusText.textContent = "Disconnected";
    activeProtocol.textContent = "DIRECT";
    activeLocation.textContent = "No active proxy";
    activeHost.textContent = "Your traffic is using direct connection";
    disconnectBtn.classList.add("hidden");
  }
}

function populateCountries() {
  const current = countryFilter.value;
  const counts = {};
  for (const code of Object.keys(COUNTRIES)) {
    counts[code] = 0;
  }
  for (const p of freeProxies) {
    const c = (p.country || "XX").toUpperCase();
    counts[c] = (counts[c] || 0) + 1;
  }

  const sorted = Object.keys(counts).sort((a, b) => {
    const diff = counts[b] - counts[a];
    if (diff !== 0) return diff;
    return (COUNTRIES[a]?.name || a).localeCompare(COUNTRIES[b]?.name || b);
  });
  countryFilter.innerHTML = `<option value="ALL">All countries (${freeProxies.length})</option>`;
  for (const code of sorted) {
    const name = COUNTRIES[code]?.name || code;
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = `${getFlagEmoji(code)} ${name} (${counts[code]})`;
    countryFilter.appendChild(opt);
  }
  if (current && (current === "ALL" || counts[current] !== undefined)) {
    countryFilter.value = current;
  }
}

function renderProxies() {
  const selected = countryFilter.value;
  const all = [
    ...myProxies.map((p) => ({ ...p, isCustom: true })),
    ...freeProxies
  ];
  const query = proxySearch.value.trim().toLowerCase();
  const byCountry =
    selected === "ALL"
      ? all
      : all.filter((p) => (p.country || "").toUpperCase() === selected);
  const filtered = (
    query
      ? byCountry.filter((p) =>
          [p.name, p.city, p.country, COUNTRIES[p.country]?.name, p.host, p.protocol]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(query)
        )
      : byCountry
  ).slice(0, 60);

  proxyListEl.innerHTML = "";
  if (filtered.length === 0) {
    proxyListEl.innerHTML = `<div style="text-align:center;color:#64748b;padding:24px;">No proxies found</div>`;
    return;
  }

  for (const p of filtered) {
    const isCurrent =
      activeProxy && activeProxy.host === p.host && Number(activeProxy.port) === Number(p.port);
    const row = document.createElement("div");
    row.className = "proxy-item";

    const flagHtml = getFlagHtml(p.country, 16);
    const label = p.name || p.city || COUNTRIES[p.country]?.name || "Proxy";
    const stats = [
      (p.protocol || "HTTP").toUpperCase(),
      p.latency ? `${p.latency}ms` : null,
      p.uptime != null ? `${p.uptime}%` : null
    ]
      .filter(Boolean)
      .join(" · ");
    row.innerHTML = `
      <div class="proxy-meta">
        <div class="proxy-title">${flagHtml} <span>${escapeHtml(label)}</span></div>
        <div class="proxy-sub">${escapeHtml(p.host)}:${Number(p.port)} · ${escapeHtml(stats)}</div>
      </div>
      <button class="connect-btn ${isCurrent ? "active" : ""}">
        ${isCurrent ? "Connected" : "Connect"}
      </button>
    `;

    row.querySelector(".connect-btn").addEventListener("click", async () => {
      const btn = row.querySelector(".connect-btn");
      if (isCurrent) {
        await chrome.runtime.sendMessage({ type: "DISCONNECT_PROXY" });
        activeProxy = null;
        renderStatus();
      } else {
        btn.disabled = true;
        btn.textContent = "Testing...";
        const res = await chrome.runtime.sendMessage({ type: "CONNECT_PROXY", proxy: p });
        if (res?.ok) {
          activeProxy = res.activeProxy || p;
          renderStatus();
          activeHost.style.color = "";
        } else {
          // Service worker rolled back; reflect the real state.
          activeProxy = res?.activeProxy || null;
          renderStatus();
          activeHost.textContent = `⚠ ${res?.error || res?.proxyError || "Connection failed — try another server"}`;
          activeHost.style.color = "#dc2626";
        }
      }
      renderProxies();
    });

    proxyListEl.appendChild(row);
  }
}

async function initPerTabSelector() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url && /^https?:\/\//i.test(tab.url)) {
      currentTabHost = new URL(tab.url).hostname.toLowerCase();
      perTabHostLabel.textContent = `Tab (${currentTabHost.slice(0, 14)}):`;
      perTabSelect.disabled = false;
    } else {
      currentTabHost = "";
      perTabHostLabel.textContent = "Tab: N/A";
      perTabSelect.disabled = true;
    }
  } catch (_) {
    perTabSelect.disabled = true;
  }

  const all = [...myProxies, ...freeProxies.slice(0, 40)];
  const assigned = currentTabHost ? perTabRules[currentTabHost] : null;
  const selKey = assigned ? `${assigned.host}:${assigned.port}` : "";

  perTabSelect.innerHTML = `<option value="">Default (Global / Direct)</option>`;
  for (const p of all) {
    const key = `${p.host}:${p.port}`;
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = `${p.name || p.city || p.country || p.host} (${p.host}:${p.port})`;
    if (selKey === key) opt.selected = true;
    perTabSelect.appendChild(opt);
  }
}

perTabSelect.addEventListener("change", async () => {
  if (!currentTabHost) return;
  const val = perTabSelect.value;
  const all = [...myProxies, ...freeProxies];
  const chosen = val ? all.find((p) => `${p.host}:${p.port}` === val) : null;
  const res = await chrome.runtime.sendMessage({
    type: "SET_PER_TAB_RULE",
    host: currentTabHost,
    proxy: chosen || null
  });
  if (res?.ok) {
    perTabRules = res.perTabRules || {};
  }
});

async function init() {
  const data = await chrome.storage.local.get([
    "freeProxies",
    "myProxies",
    "activeProxy",
    "perTabRules",
    "webrtcProtection",
    "geoSpoof",
    "proxyError",
    "proxyControl"
  ]);
  freeProxies = data.freeProxies || [];
  myProxies = data.myProxies || [];
  activeProxy = data.activeProxy || null;
  perTabRules = data.perTabRules || {};
  webrtcToggle.checked = Boolean(data.webrtcProtection);
  geoToggle.checked = Boolean(data.geoSpoof?.enabled);

  renderStatus();
  if (data.proxyControl?.warning) {
    controlWarning.textContent = `⚠ ${data.proxyControl.warning}`;
    controlWarning.classList.remove("hidden");
  }
  if (data.proxyError && !activeProxy) {
    activeHost.textContent = `⚠ ${data.proxyError}`;
    activeHost.style.color = "#dc2626";
  } else if (data.proxyError && activeProxy) {
    activeHost.textContent = `⚠ Connection failed (${data.proxyError}) — try another server`;
    activeHost.style.color = "#dc2626";
  } else {
    activeHost.style.color = "";
  }
  populateCountries();
  renderProxies();
  await initPerTabSelector();

  // Ensure live proxies are loaded in background
  const fresh = await chrome.runtime.sendMessage({ type: "ENSURE_FRESH_PROXIES" });
  if (fresh?.ok && Array.isArray(fresh.proxies) && fresh.proxies.length > 0) {
    freeProxies = fresh.proxies;
    populateCountries();
    renderProxies();
    await initPerTabSelector();
  }
}

init();
