// Shared pure logic for GrizzlyProxy by Yeasin Arafat Sadiq.
// Validation, PAC generation and import parsing live here so the
// service worker, popup and dashboard all enforce identical rules and the
// logic can be unit-tested in Node without a browser.

export const PROTOCOLS = ["HTTP", "HTTPS", "SOCKS4", "SOCKS5"];

export function normalizeProtocol(value) {
  const p = String(value || "HTTP").trim().toUpperCase();
  if (p === "SOCKS") return "SOCKS5";
  return PROTOCOLS.includes(p) ? p : null;
}

const HOSTNAME_RE =
  /^(?=.{1,253}$)[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?)*$/i;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_RE = /^[0-9a-f:]+$/i;

export function isValidHost(rawHost) {
  if (typeof rawHost !== "string") return false;
  let host = rawHost.trim();
  if (!host || host.length > 253) return false;
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  // Reject anything that could break out of a PAC string or a URL.
  if (/[\s;,"'\\/@#?<>`$(){}|]/.test(host)) return false;
  const v4 = host.match(IPV4_RE);
  if (v4) return v4.slice(1).every((octet) => Number(octet) <= 255);
  if (host.includes(":")) {
    // IPv6 literal (zone ids are not supported by chrome.proxy).
    return IPV6_RE.test(host) && host.split(":").length >= 3;
  }
  return HOSTNAME_RE.test(host);
}

export function normalizeHost(rawHost) {
  let host = String(rawHost || "").trim();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  return host.toLowerCase();
}

export function isValidPort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function cleanText(value, max = 80) {
  if (value == null) return undefined;
  const text = String(value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  return text || undefined;
}

function cleanNumber(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

// Returns a safe proxy object or null. Every proxy that reaches
// chrome.proxy, a PAC script, storage or the UI must pass through here:
// feed/import data is untrusted.
export function sanitizeProxy(input) {
  if (!input || typeof input !== "object") return null;
  const host = normalizeHost(input.host || input.ip || "");
  const port = Number(input.port);
  const protocol = normalizeProtocol(
    input.protocol || (Array.isArray(input.protocols) ? input.protocols[0] : undefined)
  );
  if (!isValidHost(host) || !isValidPort(port) || !protocol) return null;

  const countryRaw = String(input.country || "").trim().toUpperCase();
  const proxy = {
    id: cleanText(input.id, 120) || `${host}:${port}`,
    host,
    port,
    protocol,
    name: cleanText(input.name),
    city: cleanText(input.city),
    country: /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : undefined,
    username: cleanText(input.username, 256) || "",
    password: typeof input.password === "string" ? input.password.slice(0, 256) : "",
    sslVerified: input.sslVerified === true,
    latency: cleanNumber(input.latency, 0, 60000),
    uptime: cleanNumber(input.uptime, 0, 100),
    lat: cleanNumber(input.lat, -90, 90),
    lng: cleanNumber(input.lng, -180, 180),
    isCustom: input.isCustom === true
  };
  // Drop undefined keys so storage and JSON export stay clean.
  for (const key of Object.keys(proxy)) {
    if (proxy[key] === undefined) delete proxy[key];
  }
  return proxy;
}

export function sanitizeProxyList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const proxy = sanitizeProxy(item);
    if (!proxy) continue;
    const key = `${proxy.protocol}://${proxy.host}:${proxy.port}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(proxy);
  }
  return out;
}

export function proxyKey(proxy) {
  return proxy ? `${proxy.host}:${Number(proxy.port)}` : "";
}

// PAC return string for one proxy. Host is validated before this is called;
// the bracket form is required for IPv6 literals in PAC.
export function toPacProxyString(proxy) {
  const clean = sanitizeProxy(proxy);
  if (!clean) return "DIRECT";
  const host = clean.host.includes(":") ? `[${clean.host}]` : clean.host;
  if (clean.protocol === "SOCKS5") return `SOCKS5 ${host}:${clean.port}`;
  if (clean.protocol === "SOCKS4") return `SOCKS ${host}:${clean.port}`;
  if (clean.protocol === "HTTPS") return `HTTPS ${host}:${clean.port}`;
  return `PROXY ${host}:${clean.port}`;
}

const BYPASS_RE =
  /^(\*\.)?[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?)*(:\d{1,5})?$/i;

export function sanitizeBypassEntry(raw) {
  if (typeof raw !== "string") return null;
  let entry = raw.trim().toLowerCase();
  if (!entry || entry.length > 300) return null;
  if (entry === "<local>" || entry === "<-loopback>") return entry;
  // Optional scheme prefix, e.g. https://example.com
  entry = entry.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  if (/[\s;,"'\\@#?<>`$(){}|]/.test(entry)) return null;
  // IPv4 CIDR, e.g. 192.168.0.0/16
  const cidr = entry.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (cidr) {
    return isValidHost(cidr[1]) && Number(cidr[2]) <= 32 ? entry : null;
  }
  if (entry.startsWith("[") && entry.endsWith("]")) {
    return isValidHost(entry) ? entry : null;
  }
  if (IPV4_RE.test(entry)) return isValidHost(entry) ? entry : null;
  return BYPASS_RE.test(entry) ? entry : null;
}

export function sanitizeBypassList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of list.slice(0, 500)) {
    const entry = sanitizeBypassEntry(raw);
    if (entry && !seen.has(entry)) {
      seen.add(entry);
      out.push(entry);
    }
  }
  return out;
}

// JS mirror of the bypass matching embedded in the PAC script, for tests.
export function matchesBypass(host, bypassList) {
  const h = String(host || "").toLowerCase();
  for (const raw of bypassList || []) {
    const b = String(raw || "").toLowerCase();
    if (!b) continue;
    if (b === "<local>") {
      if (!h.includes(".") && !IPV4_RE.test(h)) return true;
      continue;
    }
    const cidr = b.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
    if (cidr && IPV4_RE.test(h)) {
      const toInt = (ip) =>
        ip.split(".").reduce((acc, octet) => ((acc << 8) + Number(octet)) >>> 0, 0);
      const bits = Number(cidr[2]);
      const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
      if ((toInt(h) & mask) === (toInt(cidr[1]) & mask)) return true;
      continue;
    }
    const pattern = b.replace(/:\d{1,5}$/, "");
    if (pattern.startsWith("*.")) {
      const suffix = pattern.slice(2);
      if (h === suffix || h.endsWith(`.${suffix}`)) return true;
    } else if (h === pattern) {
      return true;
    }
  }
  return false;
}

// Builds the PAC script used for per-domain routing. Chrome proxy settings
// are global, so "per-tab" routing is really per-hostname: every tab (and
// subresource) for a ruled hostname uses that proxy. Explicit domain rules
// win over the bypass list; localhost/plain hostnames always go direct.
export function buildPacScript(perTabRules, globalProxy, bypassList) {
  const rules = {};
  for (const [host, proxy] of Object.entries(perTabRules || {})) {
    const cleanHost = normalizeHost(host);
    const cleanProxy = sanitizeProxy(proxy);
    if (isValidHost(cleanHost) && cleanProxy) {
      rules[cleanHost] = toPacProxyString(cleanProxy);
    }
  }
  const bypass = sanitizeBypassList(bypassList || []);
  const globalStr = globalProxy ? toPacProxyString(globalProxy) : "DIRECT";

  return `
function FindProxyForURL(url, host) {
  var h = (host || "").toLowerCase();
  if (isPlainHostName(h) || h === "127.0.0.1" || h === "::1" || h === "localhost") return "DIRECT";
  var tabRules = ${JSON.stringify(rules)};
  if (tabRules[h]) return tabRules[h];
  var parts = h.split(".");
  for (var j = 1; j < parts.length - 1; j++) {
    var parent = parts.slice(j).join(".");
    if (tabRules[parent]) return tabRules[parent];
  }
  var bypass = ${JSON.stringify(bypass)};
  for (var i = 0; i < bypass.length; i++) {
    var b = bypass[i];
    if (!b) continue;
    if (b === "<local>") { if (isPlainHostName(h)) return "DIRECT"; continue; }
    var cidr = b.match(/^(\\d{1,3}(?:\\.\\d{1,3}){3})\\/(\\d{1,2})$/);
    if (cidr) {
      var bits = parseInt(cidr[2], 10);
      var m = bits === 0 ? "0.0.0.0" : [0,8,16,24].map(function (s) {
        var n = Math.max(0, Math.min(8, bits - s));
        return n === 0 ? 0 : 256 - Math.pow(2, 8 - n);
      }).join(".");
      if (isInNet(h, cidr[1], m)) return "DIRECT";
      continue;
    }
    var pattern = b.replace(/:\\d{1,5}$/, "");
    if (pattern.indexOf("*.") === 0) {
      var suffix = pattern.slice(2);
      if (h === suffix || shExpMatch(h, "*." + suffix)) return "DIRECT";
    } else if (h === pattern) {
      return "DIRECT";
    }
  }
  return ${JSON.stringify(globalStr)};
}`;
}

// Parses one proxy per line. Supported forms:
//   host:port
//   protocol://host:port
//   protocol://user:pass@host:port   (password may contain @ and : if encoded)
//   host:port:username:password
//   [ipv6]:port
export function parseProxyLine(line, index = 0) {
  const raw = String(line || "").trim();
  if (!raw || raw.startsWith("#")) return null;

  let protocol = "HTTP";
  let rest = raw;
  const protoMatch = raw.match(/^(https?|socks[45]?):\/\/(.+)$/i);
  if (protoMatch) {
    protocol = normalizeProtocol(protoMatch[1]) || "HTTP";
    rest = protoMatch[2];
  }

  let username = "";
  let password = "";
  const atIndex = rest.lastIndexOf("@");
  if (atIndex > 0) {
    const auth = rest.slice(0, atIndex);
    rest = rest.slice(atIndex + 1);
    const colon = auth.indexOf(":");
    if (colon >= 0) {
      username = safeDecode(auth.slice(0, colon));
      password = safeDecode(auth.slice(colon + 1));
    } else {
      username = safeDecode(auth);
    }
  }

  let host = "";
  let port = NaN;
  if (rest.startsWith("[")) {
    const close = rest.indexOf("]");
    if (close < 0) return null;
    host = rest.slice(1, close);
    const tail = rest.slice(close + 1);
    if (!tail.startsWith(":")) return null;
    const tailParts = tail.slice(1).split(":");
    port = Number(tailParts[0]);
    if (!username && tailParts[1]) username = tailParts[1];
    if (!password && tailParts.length > 2) password = tailParts.slice(2).join(":");
  } else {
    const parts = rest.split(":");
    if (parts.length < 2) return null;
    host = parts[0].trim();
    port = Number(parts[1]);
    if (!username && parts[2]) username = parts[2].trim();
    if (!password && parts.length > 3) password = parts.slice(3).join(":");
  }

  return sanitizeProxy({
    id: `custom-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    name: `${host}:${port}`,
    protocol,
    host,
    port,
    username,
    password,
    isCustom: true
  });
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch (_) {
    return value;
  }
}

export function parseProxyLines(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const parsed = [];
  lines.forEach((line, i) => {
    const proxy = parseProxyLine(line, i);
    if (proxy) parsed.push(proxy);
  });
  return sanitizeProxyList(parsed);
}

export function parseJsonProxyList(jsonData) {
  const arr = Array.isArray(jsonData)
    ? jsonData
    : Array.isArray(jsonData?.proxies)
      ? jsonData.proxies
      : Array.isArray(jsonData?.data)
        ? jsonData.data
        : [];
  const parsed = [];
  arr.forEach((item, i) => {
    if (typeof item === "string") {
      const proxy = parseProxyLine(item, i);
      if (proxy) parsed.push(proxy);
    } else if (item && typeof item === "object") {
      const proxy = sanitizeProxy({
        ...item,
        id: item.id || `custom-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`,
        name: item.name || item.city || `${item.host || item.ip}:${item.port}`,
        isCustom: true
      });
      if (proxy) parsed.push(proxy);
    }
  });
  return sanitizeProxyList(parsed);
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

