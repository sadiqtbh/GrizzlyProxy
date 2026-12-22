import {
  COUNTRIES,
  DEFAULT_BYPASS_LIST,
  USER_AGENT_PRESETS,
  getFlagEmoji,
  getFlagHtml
} from "../data/proxies.js";
import {
  escapeHtml,
  parseJsonProxyList,
  parseProxyLines,
  sanitizeBypassList,
  sanitizeProxy,
  sanitizeProxyList
} from "../lib/proxy-utils.js";

let freeProxies = [];
let myProxies = [];
let activeProxy = null;
let perTabRules = {};

// --- Navigation ---
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    const viewId = btn.dataset.view;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${viewId}`)?.classList.add("active");
  });
});

// --- Active Banner & Sidebar Live Proxy ---
const activeBanner = document.getElementById("activeBanner");
const bannerText = document.getElementById("bannerText");
document.getElementById("bannerDisconnectBtn").addEventListener("click", disconnectProxy);

const sidebarCheckIpBtn = document.getElementById("sidebarCheckIpBtn");
const curIpAddr = document.getElementById("curIpAddr");
const curIpCountry = document.getElementById("curIpCountry");
const curIpCity = document.getElementById("curIpCity");

async function checkLiveIp() {
  sidebarCheckIpBtn.disabled = true;
  curIpAddr.textContent = "Checking...";
  curIpCountry.textContent = "—";
  curIpCity.textContent = "—";
  try {
    const res = await fetch("https://ipwho.is/", {
      signal: AbortSignal.timeout(8000)
    });
    const data = await res.json();
    if (data && data.ip) {
      curIpAddr.textContent = data.ip;
      const flagHtml = data.country_code ? getFlagHtml(data.country_code, 14) : "";
      curIpCountry.innerHTML = `${flagHtml} <span>${escapeHtml(data.country || "—")}</span>`;
      curIpCountry.style.display = "inline-flex";
      curIpCountry.style.alignItems = "center";
      curIpCountry.style.gap = "5px";
      curIpCity.textContent = data.city || "—";
    } else {
      throw new Error("Invalid response");
    }
  } catch (_) {
    try {
      const res2 = await fetch("https://api.ipify.org?format=json", {
        signal: AbortSignal.timeout(6000)
      });
      const data2 = await res2.json();
      curIpAddr.textContent = data2.ip;
    } catch (__) {
      curIpAddr.textContent = "Timeout";
    }
  }
  sidebarCheckIpBtn.disabled = false;
}

sidebarCheckIpBtn.addEventListener("click", checkLiveIp);

async function connectProxy(proxy) {
  const res = await chrome.runtime.sendMessage({ type: "CONNECT_PROXY", proxy });
  if (res?.ok) {
    activeProxy = res.activeProxy || proxy;
  } else {
    activeProxy = res?.activeProxy || null;
    alert(res?.error || res?.proxyError || "Proxy connection failed. Try another server.");
  }
  renderActiveBanner();
  renderFreeProxies();
  renderMyProxies();
  checkLiveIp();
}

async function disconnectProxy() {
  await chrome.runtime.sendMessage({ type: "DISCONNECT_PROXY" });
  activeProxy = null;
  renderActiveBanner();
  renderFreeProxies();
  renderMyProxies();
  checkLiveIp();
}

function isProxyActive(p) {
  return (
    activeProxy &&
    activeProxy.host === p.host &&
    Number(activeProxy.port) === Number(p.port)
  );
}

function renderActiveBanner() {
  if (!activeProxy) {
    activeBanner.classList.add("hidden");
    return;
  }
  const flagHtml = getFlagHtml(activeProxy.country, 18);
  const label = activeProxy.name || activeProxy.city || COUNTRIES[activeProxy.country]?.name || "Custom";
  bannerText.innerHTML = `Connected: ${flagHtml} ${escapeHtml(label)} (${escapeHtml(activeProxy.host)}:${activeProxy.port} · ${escapeHtml((activeProxy.protocol || "HTTP").toUpperCase())})`;
  activeBanner.classList.remove("hidden");
}

// --- 1. Proxy Free View ---
const freeProxyHeading = document.getElementById("freeProxyHeading");
const countryDropdown = document.getElementById("countryDropdown");
const countryDropdownBtn = document.getElementById("countryDropdownBtn");
const countryDropdownLabel = document.getElementById("countryDropdownLabel");
const countryDropdownMenu = document.getElementById("countryDropdownMenu");
const freeProxyGroups = document.getElementById("freeProxyGroups");
const refreshProxiesBtn = document.getElementById("refreshProxiesBtn");

let selectedCountry = "ALL";
let freeProxyQuery = "";

countryDropdownBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  countryDropdownMenu.classList.toggle("hidden");
});

document.addEventListener("click", (e) => {
  if (!countryDropdown.contains(e.target)) {
    countryDropdownMenu.classList.add("hidden");
  }
});

document.getElementById("freeProxySearch")?.addEventListener("input", (e) => {
  freeProxyQuery = e.target.value.trim().toLowerCase();
  renderFreeProxies();
});

refreshProxiesBtn.addEventListener("click", async () => {
  refreshProxiesBtn.disabled = true;
  refreshProxiesBtn.textContent = "Refreshing...";
  const res = await chrome.runtime.sendMessage({ type: "REFRESH_FREE_PROXIES" });
  if (res?.ok && res.proxies) {
    freeProxies = res.proxies;
    populateCountryDropdown();
    renderFreeProxies();
  }
  refreshProxiesBtn.disabled = false;
  refreshProxiesBtn.textContent = "↻ Refresh";
});

function updateDropdownTrigger(counts) {
  if (selectedCountry === "ALL") {
    countryDropdownLabel.textContent = "Choose a country";
  } else {
    const name = COUNTRIES[selectedCountry]?.name || selectedCountry;
    const flagHtml = getFlagHtml(selectedCountry, 16);
    countryDropdownLabel.innerHTML = `${flagHtml} <span>${escapeHtml(name)} (${counts[selectedCountry] ?? 0})</span>`;
  }
}

function populateCountryDropdown() {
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
    const nameA = COUNTRIES[a]?.name || a;
    const nameB = COUNTRIES[b]?.name || b;
    return nameA.localeCompare(nameB);
  });

  countryDropdownMenu.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = `custom-select-option ${selectedCountry === "ALL" ? "active" : ""}`;
  allBtn.innerHTML = `<span class="custom-opt-left">🌐 <span>All countries</span></span><span class="custom-opt-count">${freeProxies.length}</span>`;
  allBtn.addEventListener("click", () => {
    selectedCountry = "ALL";
    countryDropdownMenu.classList.add("hidden");
    populateCountryDropdown();
    renderFreeProxies();
  });
  countryDropdownMenu.appendChild(allBtn);

  for (const code of sorted) {
    const name = COUNTRIES[code]?.name || code;
    const flagHtml = getFlagHtml(code, 17);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `custom-select-option ${selectedCountry === code ? "active" : ""}`;
    btn.innerHTML = `<span class="custom-opt-left">${flagHtml} <span>${escapeHtml(name)}</span></span><span class="custom-opt-count">${counts[code]}</span>`;
    btn.addEventListener("click", () => {
      selectedCountry = code;
      countryDropdownMenu.classList.add("hidden");
      populateCountryDropdown();
      renderFreeProxies();
    });
    countryDropdownMenu.appendChild(btn);
  }

  updateDropdownTrigger(counts);
}

function renderFreeProxies() {
  freeProxyHeading.textContent = `Free Proxy List - Updated Daily (${freeProxies.length} Proxies)`;
  const selected = selectedCountry;

  // Group by country
  const groups = {};
  for (const p of freeProxies) {
    const code = (p.country || "XX").toUpperCase();
    if (selected !== "ALL" && code !== selected) continue;
    if (
      freeProxyQuery &&
      ![p.city, p.country, COUNTRIES[code]?.name, p.host, p.protocol]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(freeProxyQuery)
    ) {
      continue;
    }
    if (!groups[code]) groups[code] = [];
    groups[code].push(p);
  }

  freeProxyGroups.innerHTML = "";
  const sortedCodes = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);

  if (sortedCodes.length === 0) {
    const selectedName = COUNTRIES[selected]?.name || selected;
    freeProxyGroups.innerHTML = `
      <div class="panel-card">
        <p style="margin-bottom:10px;">No live free public proxies are currently online for <strong>${escapeHtml(selectedName)}</strong>.</p>
        <button id="goMyProxiesBtn" class="btn btn-primary">Add Custom ${escapeHtml(selectedName)} Proxy in My Proxies</button>
      </div>
    `;
    document.getElementById("goMyProxiesBtn")?.addEventListener("click", () => {
      document.querySelector('.nav-item[data-view="my-proxies"]')?.click();
    });
    return;
  }

  for (const code of sortedCodes) {
    const list = groups[code];
    const countryName = COUNTRIES[code]?.name || code;
    const flagHtml = getFlagHtml(code, 22);

    const card = document.createElement("div");
    card.className = "country-card";
    card.innerHTML = `
      <div class="country-header">
        <span class="country-flag">${flagHtml}</span>
        <span>${escapeHtml(countryName)} (${list.length})</span>
      </div>
      <div class="proxy-grid"></div>
    `;

    const grid = card.querySelector(".proxy-grid");
    for (const p of list) {
      const connected = isProxyActive(p);
      const stats = [
        (p.protocol || "HTTP").toUpperCase(),
        p.latency ? `${p.latency}ms` : null,
        p.uptime != null ? `${p.uptime}%` : null
      ]
        .filter(Boolean)
        .join(" · ");
      const item = document.createElement("div");
      item.className = `proxy-card ${connected ? "is-connected" : ""}`;
      item.innerHTML = `
        <div class="proxy-info">
          <div class="proxy-city">${escapeHtml(p.city || countryName)}</div>
          <div class="proxy-host">${escapeHtml(p.host)}:${Number(p.port)} · ${escapeHtml(stats)}</div>
        </div>
        <button class="btn ${connected ? "btn-connected" : "btn-primary"}">
          ${connected ? "Disconnect" : "Connect"}
        </button>
      `;
      item.querySelector("button").addEventListener("click", () => {
        if (connected) disconnectProxy();
        else connectProxy(p);
      });
      grid.appendChild(item);
    }

    freeProxyGroups.appendChild(card);
  }
}

// --- 2. My Proxies View ---
const myProxiesCountEl = document.getElementById("myProxiesCount");
const myProxiesGrid = document.getElementById("myProxiesGrid");
const importProxyStatus = document.getElementById("importProxyStatus");

document.getElementById("addProxyForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const host = document.getElementById("customHost").value.trim();
  const port = Number(document.getElementById("customPort").value);
  if (!host || !port) return;

  const newProxy = sanitizeProxy({
    id: `custom-${Date.now()}`,
    name: document.getElementById("customName").value.trim() || `${host}:${port}`,
    protocol: document.getElementById("customProtocol").value,
    host,
    port,
    username: document.getElementById("customUser").value.trim(),
    password: document.getElementById("customPass").value,
    isCustom: true
  });
  if (!newProxy) {
    flashStatus(importProxyStatus, "Invalid host or port. Check the proxy details and try again.");
    return;
  }

  myProxies.unshift(newProxy);
  await chrome.storage.local.set({ myProxies });
  e.target.reset();
  renderMyProxies();
});

document.getElementById("bulkImportBtn").addEventListener("click", async () => {
  const raw = document.getElementById("bulkProxyInput").value.trim();
  if (!raw) return;
  const imported = parseProxyLines(raw);
  if (imported.length > 0) {
    myProxies = sanitizeProxyList([...imported, ...myProxies]);
    await chrome.storage.local.set({ myProxies });
    document.getElementById("bulkProxyInput").value = "";
    renderMyProxies();
    flashStatus(importProxyStatus, `Imported ${imported.length} proxies!`);
  } else {
    flashStatus(importProxyStatus, "No valid proxies found.");
  }
});

document.getElementById("proxyFileUpload").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    let imported = [];
    if (file.name.toLowerCase().endsWith(".json") || text.trim().startsWith("[") || text.trim().startsWith("{")) {
      imported = parseJsonProxyList(JSON.parse(text));
    } else {
      imported = parseProxyLines(text);
    }
    if (imported.length > 0) {
      myProxies = sanitizeProxyList([...imported, ...myProxies]);
      await chrome.storage.local.set({ myProxies });
      renderMyProxies();
      flashStatus(importProxyStatus, `Uploaded ${imported.length} proxies from ${file.name}!`);
    } else {
      flashStatus(importProxyStatus, "No valid proxies found in file.");
    }
  } catch (err) {
    flashStatus(importProxyStatus, "Invalid proxy file format.");
  }
  e.target.value = "";
});

function renderMyProxies() {
  myProxiesCountEl.textContent = String(myProxies.length);
  myProxiesGrid.innerHTML = "";

  if (myProxies.length === 0) {
    myProxiesGrid.innerHTML = `<p class="hint">No custom proxies saved yet. Add one above.</p>`;
    return;
  }

  for (const p of myProxies) {
    const connected = isProxyActive(p);
    const card = document.createElement("div");
    card.className = `proxy-card ${connected ? "is-connected" : ""}`;
    card.innerHTML = `
      <div class="proxy-info">
        <div class="proxy-city">${escapeHtml(p.name || p.host)}</div>
        <div class="proxy-host">${escapeHtml(p.host)}:${p.port} · ${escapeHtml(p.protocol || "HTTP")}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button class="btn ${connected ? "btn-connected" : "btn-primary"} action-conn">
          ${connected ? "Disconnect" : "Connect"}
        </button>
        <button class="btn btn-outline action-del" title="Delete">✕</button>
      </div>
    `;
    card.querySelector(".action-conn").addEventListener("click", () => {
      if (connected) disconnectProxy();
      else connectProxy(p);
    });
    card.querySelector(".action-del").addEventListener("click", async () => {
      if (connected) await disconnectProxy();
      myProxies = myProxies.filter((item) => item.id !== p.id);
      await chrome.storage.local.set({ myProxies });
      renderMyProxies();
    });
    myProxiesGrid.appendChild(card);
  }
}

// --- 2B. Per-Tab Proxy View ---
const perTabCountEl = document.getElementById("perTabCount");
const perTabListEl = document.getElementById("perTabList");
const perTabRulesListEl = document.getElementById("perTabRulesList");

document.getElementById("refreshTabsBtn").addEventListener("click", renderPerTabView);
document.getElementById("clearPerTabBtn").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "CLEAR_PER_TAB_RULES" });
  perTabRules = {};
  renderPerTabView();
});

function buildProxySelectOptions(selectedProxy) {
  const all = [
    ...myProxies.map((p) => ({ ...p, group: "My Proxies" })),
    ...freeProxies.slice(0, 60).map((p) => ({ ...p, group: "Free Proxies" }))
  ];
  const selKey = selectedProxy ? `${selectedProxy.host}:${selectedProxy.port}` : "";
  let html = `<option value="">Default (Global / Direct)</option>`;
  for (const p of all) {
    const key = `${p.host}:${p.port}`;
    const label = `${p.group === "My Proxies" ? "[My] " : ""}${p.name || p.city || p.country || p.host} (${p.host}:${p.port} · ${p.protocol || "HTTP"})`;
    html += `<option value="${escapeHtml(key)}" ${selKey === key ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }
  return html;
}

async function renderPerTabView() {
  const ruleKeys = Object.keys(perTabRules || {});
  perTabCountEl.textContent = String(ruleKeys.length);

  // Render open tabs
  const tabs = await chrome.tabs.query({});
  perTabListEl.innerHTML = "";
  const webTabs = tabs.filter((t) => t.url && /^https?:\/\//i.test(t.url));

  if (webTabs.length === 0) {
    perTabListEl.innerHTML = `<p class="hint">No HTTP/HTTPS tabs currently open.</p>`;
  } else {
    const allProxies = [...myProxies, ...freeProxies];
    for (const tab of webTabs) {
      let host = "";
      try {
        host = new URL(tab.url).hostname.toLowerCase();
      } catch (_) {
        continue;
      }
      const assigned = perTabRules[host] || null;
      const row = document.createElement("div");
      row.className = "cookie-row";
      row.innerHTML = `
        <div class="cookie-main">
          <div class="cookie-name">${escapeHtml(tab.title || host)}</div>
          <div class="cookie-meta">${escapeHtml(host)}</div>
        </div>
        <select class="input" style="width:260px;">${buildProxySelectOptions(assigned)}</select>
      `;
      row.querySelector("select").addEventListener("change", async (e) => {
        const val = e.target.value;
        const chosen = val ? allProxies.find((p) => `${p.host}:${p.port}` === val) : null;
        const res = await chrome.runtime.sendMessage({
          type: "SET_PER_TAB_RULE",
          host,
          proxy: chosen || null
        });
        if (res?.ok) {
          perTabRules = res.perTabRules || {};
          renderPerTabView();
        }
      });
      perTabListEl.appendChild(row);
    }
  }

  // Render active rules
  perTabRulesListEl.innerHTML = "";
  if (ruleKeys.length === 0) {
    perTabRulesListEl.innerHTML = `<p class="hint">No per-tab proxy rules active.</p>`;
  } else {
    for (const host of ruleKeys) {
      const p = perTabRules[host];
      const row = document.createElement("div");
      row.className = "cookie-row";
      row.innerHTML = `
        <div class="cookie-main">
          <div class="cookie-name">${escapeHtml(host)}</div>
          <div class="cookie-meta">${escapeHtml(p.host)}:${p.port} · ${escapeHtml(p.protocol || "HTTP")}</div>
        </div>
        <button class="btn btn-danger-sm">Remove</button>
      `;
      row.querySelector("button").addEventListener("click", async () => {
        const res = await chrome.runtime.sendMessage({
          type: "SET_PER_TAB_RULE",
          host,
          proxy: null
        });
        if (res?.ok) {
          perTabRules = res.perTabRules || {};
          renderPerTabView();
        }
      });
      perTabRulesListEl.appendChild(row);
    }
  }
}

// --- 3. Bypass List ---
const bypassTextarea = document.getElementById("bypassTextarea");
const bypassStatus = document.getElementById("bypassStatus");

document.getElementById("saveBypassBtn").addEventListener("click", async () => {
  const rawList = bypassTextarea.value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const list = sanitizeBypassList(rawList);
  const res = await chrome.runtime.sendMessage({
    type: "UPDATE_BYPASS_LIST",
    bypassList: list
  });
  bypassTextarea.value = (res?.bypassList || list).join("\n");
  const removed = rawList.length - list.length;
  flashStatus(
    bypassStatus,
    removed > 0
      ? `Bypass list saved (${removed} invalid entr${removed === 1 ? "y" : "ies"} removed).`
      : "Bypass list saved!"
  );
});

document.getElementById("resetBypassBtn").addEventListener("click", async () => {
  bypassTextarea.value = DEFAULT_BYPASS_LIST.join("\n");
  await chrome.runtime.sendMessage({ type: "UPDATE_BYPASS_LIST", bypassList: DEFAULT_BYPASS_LIST });
  flashStatus(bypassStatus, "Reset to defaults!");
});

// --- 4. User Agent ---
const uaEnabledToggle = document.getElementById("uaEnabledToggle");
const uaPresetSelect = document.getElementById("uaPresetSelect");
const uaCustomInput = document.getElementById("uaCustomInput");
const uaStatus = document.getElementById("uaStatus");

USER_AGENT_PRESETS.forEach((preset) => {
  const opt = document.createElement("option");
  opt.value = preset.value;
  opt.textContent = preset.label;
  uaPresetSelect.appendChild(opt);
});

uaPresetSelect.addEventListener("change", () => {
  if (uaPresetSelect.value) {
    uaCustomInput.value = uaPresetSelect.value;
  }
});

document.getElementById("saveUaBtn").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({
    type: "UPDATE_USER_AGENT",
    userAgent: {
      enabled: uaEnabledToggle.checked,
      value: uaCustomInput.value.trim()
    }
  });
  flashStatus(uaStatus, "User-Agent updated!");
});

// --- 5. Basic Setting ---
const settingWebrtcToggle = document.getElementById("settingWebrtcToggle");
const settingAutoRestoreToggle = document.getElementById("settingAutoRestoreToggle");
const settingGeoToggle = document.getElementById("settingGeoToggle");
const settingGeoMatchProxy = document.getElementById("settingGeoMatchProxy");
const geoLat = document.getElementById("geoLat");
const geoLng = document.getElementById("geoLng");

settingWebrtcToggle.addEventListener("change", async () => {
  await chrome.runtime.sendMessage({ type: "UPDATE_WEBRTC", enabled: settingWebrtcToggle.checked });
});

settingAutoRestoreToggle.addEventListener("change", async () => {
  await chrome.storage.local.set({ autoRestore: settingAutoRestoreToggle.checked });
});

async function saveGeoSettings() {
  await chrome.storage.local.set({
    geoSpoof: {
      enabled: settingGeoToggle.checked,
      matchProxy: settingGeoMatchProxy.checked,
      lat: Number(geoLat.value) || 37.0902,
      lng: Number(geoLng.value) || -95.7129
    }
  });
}

settingGeoToggle.addEventListener("change", saveGeoSettings);
settingGeoMatchProxy.addEventListener("change", saveGeoSettings);
document.getElementById("saveGeoBtn").addEventListener("click", saveGeoSettings);

document.getElementById("exportSettingsBtn").addEventListener("click", async () => {
  if (
    !confirm(
      "This backup contains your proxy passwords in plain text. Anyone with the file can use them. Export anyway?"
    )
  ) {
    return;
  }
  const all = await chrome.storage.local.get([
    "freeProxies", "myProxies", "activeProxy", "lastProxy", "perTabRules",
    "bypassList", "userAgent", "webrtcProtection", "geoSpoof", "autoRestore"
  ]);
  const blob = new Blob([JSON.stringify(all, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "grizzly-proxy-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("importSettingsInput").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Not a GrizzlyProxy backup");
    }
    // Allowlist + sanitize: a backup file must not be able to inject an
    // arbitrary proxy, PAC payload or unknown storage keys.
    const clean = {};
    if (Array.isArray(parsed.myProxies)) {
      clean.myProxies = sanitizeProxyList(parsed.myProxies).map((p) => ({
        ...p,
        isCustom: true
      }));
    }
    if (Array.isArray(parsed.freeProxies)) {
      clean.freeProxies = sanitizeProxyList(parsed.freeProxies);
    }
    if (parsed.activeProxy) clean.activeProxy = sanitizeProxy(parsed.activeProxy);
    if (parsed.lastProxy) clean.lastProxy = sanitizeProxy(parsed.lastProxy);
    if (parsed.perTabRules && typeof parsed.perTabRules === "object") {
      clean.perTabRules = {};
      for (const [host, proxy] of Object.entries(parsed.perTabRules)) {
        const cleanProxy = sanitizeProxy(proxy);
        if (cleanProxy) clean.perTabRules[String(host).toLowerCase()] = cleanProxy;
      }
    }
    if (Array.isArray(parsed.bypassList)) {
      clean.bypassList = sanitizeBypassList(parsed.bypassList);
    }
    if (parsed.userAgent && typeof parsed.userAgent === "object") {
      clean.userAgent = {
        enabled: Boolean(parsed.userAgent.enabled),
        value: String(parsed.userAgent.value || "").slice(0, 512)
      };
    }
    if (typeof parsed.webrtcProtection === "boolean") {
      clean.webrtcProtection = parsed.webrtcProtection;
    }
    if (typeof parsed.autoRestore === "boolean") clean.autoRestore = parsed.autoRestore;
    if (parsed.geoSpoof && typeof parsed.geoSpoof === "object") {
      clean.geoSpoof = {
        enabled: Boolean(parsed.geoSpoof.enabled),
        matchProxy: parsed.geoSpoof.matchProxy !== false,
        lat: Math.min(90, Math.max(-90, Number(parsed.geoSpoof.lat) || 37.0902)),
        lng: Math.min(180, Math.max(-180, Number(parsed.geoSpoof.lng) || -95.7129))
      };
    }
    await chrome.storage.local.set(clean);
    await chrome.runtime.sendMessage({ type: "REAPPLY_SETTINGS" });
    await init();
  } catch (err) {
    alert("Invalid JSON backup file.");
  }
});

// --- 6. Cookie Editor ---
const cookieDomainInput = document.getElementById("cookieDomainInput");
const cookiesTableWrap = document.getElementById("cookiesTableWrap");

async function loadCookies() {
  const domain = cookieDomainInput.value.trim();
  const query = domain ? { domain } : {};
  const cookies = await chrome.cookies.getAll(query);

  cookiesTableWrap.innerHTML = "";
  if (cookies.length === 0) {
    cookiesTableWrap.innerHTML = `<p class="hint">No cookies found${domain ? ` for "${escapeHtml(domain)}"` : ""}.</p>`;
    return;
  }

  for (const c of cookies.slice(0, 150)) {
    const row = document.createElement("div");
    row.className = "cookie-row";
    row.innerHTML = `
      <div class="cookie-main">
        <div class="cookie-name">${escapeHtml(c.name)} <span style="font-weight:400;color:#6b7280;">(${escapeHtml(c.domain)})</span></div>
        <div class="cookie-meta">${escapeHtml(c.value)}</div>
      </div>
      <button class="btn btn-danger-sm">Delete</button>
    `;
    row.querySelector("button").addEventListener("click", async () => {
      const protocol = c.secure ? "https://" : "http://";
      const cleanDomain = c.domain.startsWith(".") ? c.domain.slice(1) : c.domain;
      await chrome.cookies.remove({
        url: `${protocol}${cleanDomain}${c.path}`,
        name: c.name,
        storeId: c.storeId
      });
      loadCookies();
    });
    cookiesTableWrap.appendChild(row);
  }
}

document.getElementById("loadCookiesBtn").addEventListener("click", loadCookies);

document.getElementById("addCookieForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = document.getElementById("cookieUrl").value.trim();
  const name = document.getElementById("cookieName").value.trim();
  const value = document.getElementById("cookieValue").value;
  const path = document.getElementById("cookiePath").value.trim() || "/";
  if (!/^https?:\/\//i.test(url)) {
    alert("Cookie URL must start with http:// or https://");
    return;
  }
  try {
    await chrome.cookies.set({ url, name, value, path });
    loadCookies();
  } catch (err) {
    alert("Failed to set cookie: " + err.message);
  }
});

document.getElementById("exportCookiesBtn").addEventListener("click", async () => {
  const domain = cookieDomainInput.value.trim();
  const cookies = await chrome.cookies.getAll(domain ? { domain } : {});
  const blob = new Blob([JSON.stringify(cookies, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cookies-${domain || "all"}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("clearCookiesBtn").addEventListener("click", async () => {
  const domain = cookieDomainInput.value.trim();
  if (!domain) {
    alert("Enter a domain first to clear its cookies.");
    return;
  }
  const cookies = await chrome.cookies.getAll({ domain });
  if (!confirm(`Delete all ${cookies.length} cookies for ${domain}? This cannot be undone.`)) {
    return;
  }
  for (const c of cookies) {
    const protocol = c.secure ? "https://" : "http://";
    const cleanDomain = c.domain.startsWith(".") ? c.domain.slice(1) : c.domain;
    await chrome.cookies.remove({
      url: `${protocol}${cleanDomain}${c.path}`,
      name: c.name,
      storeId: c.storeId
    });
  }
  loadCookies();
});

// --- Helpers ---
function flashStatus(el, text) {
  el.textContent = text;
  setTimeout(() => {
    el.textContent = "";
  }, 2500);
}

// --- Init ---
async function init() {
  const data = await chrome.storage.local.get([
    "freeProxies",
    "myProxies",
    "activeProxy",
    "perTabRules",
    "bypassList",
    "userAgent",
    "webrtcProtection",
    "geoSpoof",
    "autoRestore",
    "proxyControl"
  ]);

  freeProxies = data.freeProxies || [];
  myProxies = data.myProxies || [];
  activeProxy = data.activeProxy || null;
  perTabRules = data.perTabRules || {};

  bypassTextarea.value = (data.bypassList || DEFAULT_BYPASS_LIST).join("\n");
  uaEnabledToggle.checked = Boolean(data.userAgent?.enabled);
  uaCustomInput.value = data.userAgent?.value || "";
  settingWebrtcToggle.checked = Boolean(data.webrtcProtection);
  settingAutoRestoreToggle.checked = data.autoRestore !== false;
  settingGeoToggle.checked = Boolean(data.geoSpoof?.enabled);
  settingGeoMatchProxy.checked = data.geoSpoof?.matchProxy !== false;
  geoLat.value = data.geoSpoof?.lat ?? 37.0902;
  geoLng.value = data.geoSpoof?.lng ?? -95.7129;

  renderActiveBanner();
  if (data.proxyControl?.warning) {
    bannerText.textContent = `⚠ ${data.proxyControl.warning}`;
    activeBanner.classList.remove("hidden");
  }
  checkLiveIp();
  populateCountryDropdown();
  renderFreeProxies();
  renderMyProxies();
  renderPerTabView();


  // Ensure live proxies are fetched if stale
  const fresh = await chrome.runtime.sendMessage({ type: "ENSURE_FRESH_PROXIES" });
  if (fresh?.ok && Array.isArray(fresh.proxies) && fresh.proxies.length > 0) {
    freeProxies = fresh.proxies;
    populateCountryDropdown();
    renderFreeProxies();
  }
}

init();
