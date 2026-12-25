
> [!IMPORTANT]
> **🌟 100% Open Source & Free** — the full source code is public in this repo under the [MIT license](LICENSE). If it helps you, [⭐ star this repo](https://github.com/sadiqtbh/GrizzlyProxy/stargazers) — it really helps other people find it.

<div align="center">

[![GitHub stars](https://img.shields.io/github/stars/sadiqtbh/GrizzlyProxy?style=for-the-badge&logo=github)](https://github.com/sadiqtbh/GrizzlyProxy/stargazers)

</div>

<p align="center">
  <img src="icons/icon128.png" width="112" height="112" alt="GrizzlyProxy icon" />
</p>

<h1 align="center">[Open Source] GrizzlyProxy</h1>

<p align="center"><strong>Free proxies, per-domain routing and browser tools — in one extension. No account. Everything stays on your device.</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0-blue" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" />
  <img src="https://img.shields.io/badge/Manifest-V3-orange" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/price-free-brightgreen" alt="Free" />
  <img src="https://img.shields.io/badge/account-not%20required-lightgrey" alt="No account required" />
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#install">Install</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#permissions">Permissions</a> ·
  <a href="#support">Support</a>
</p>

<p align="center">
  <img src="docs/01-popup.png" alt="GrizzlyProxy popup — connected proxy, search, per-domain routing, WebRTC Guard and GPS Spoof" width="100%" />
</p>
<p align="center"><em>Connect, search, route a single domain, or guard against leaks — right from the popup.</em></p>

## Features

### 1. Free proxy list, refreshed for you

Browse free HTTP, HTTPS and SOCKS proxies grouped by country, search by city, country or host, filter by country, and connect in one click. A dead proxy is detected and rolled back automatically, so your browsing never gets stuck. The list refreshes from public sources, with a built-in fallback list so the extension works straight away.

![Free proxy dashboard](docs/02-dashboard-free-proxies.png)

### 2. Bring your own proxies

Add your own HTTP, HTTPS, SOCKS4 or SOCKS5 proxies — with username/password auto-auth — or bulk-import a whole list by pasting lines or uploading a `.txt` / `.json` file.

![My Proxies — add and bulk-import custom proxies](docs/03-dashboard-my-proxies.png)

### 3. Per-domain routing (per-tab rules)

Pick a proxy for a tab and GrizzlyProxy routes that domain — every tab and subresource for the hostname and its subdomains — through it, while everything else stays direct (or on your global proxy). Chrome proxy settings are global, so rules apply by hostname via a dynamic PAC script built from your rules; domain rules take priority over the bypass list.

![Per-domain proxy rules](docs/04-dashboard-per-tab.png)

### 4. Bypass list

Domains, wildcards and IP/CIDR ranges that should never go through the proxy — localhost and private networks are bypassed by default.

### 5. User-agent switching

Preset browser profiles (Chrome, Firefox, Safari, iPhone, Android, Edge) or your own custom User-Agent string, applied to outgoing requests.

### 6. Cookie editor

Inspect, add, edit, export and delete cookies for any domain — locally, in the dashboard.

![Cookie editor](docs/05-dashboard-cookie-editor.png)

### 7. Leak protection & GPS spoofing

WebRTC leak protection stops your real IP leaking around the proxy. Optional GPS spoofing overrides the browser Geolocation API, and can follow your connected proxy's country.

![Settings — WebRTC protection, auto-restore and GPS spoofing](docs/06-dashboard-settings.png)

### 8. Current IP, shortcuts, dark mode and local backup

See your current IP, country and city at a glance. Press **Alt+Shift+P** to connect/disconnect your last proxy and **Alt+Shift+G** to open the dashboard. The dashboard and popup follow your system dark mode. Export or import all your settings as one JSON file — no account, no cloud sync.

## Screenshots

| Popup | Free proxies | My proxies |
| --- | --- | --- |
| ![Popup](docs/01-popup.png) | ![Free proxies](docs/02-dashboard-free-proxies.png) | ![My proxies](docs/03-dashboard-my-proxies.png) |

| Per-domain routing | Cookie editor | Settings |
| --- | --- | --- |
| ![Per-domain routing](docs/04-dashboard-per-tab.png) | ![Cookie editor](docs/05-dashboard-cookie-editor.png) | ![Settings](docs/06-dashboard-settings.png) |

## Install

- **Chrome Web Store (recommended):** <a href="https://chromewebstore.google.com/detail/bjghbihncjpkjpbhppjgakdkpeepfcbh"><img src="https://developer.chrome.com/static/docs/webstore/branding/image/iNEddTyWiMfLSwFD6qGq.png" alt="Available in the Chrome Web Store" width="206" height="58"></a> [Add GrizzlyProxy to Chrome](https://chromewebstore.google.com/detail/bjghbihncjpkjpbhppjgakdkpeepfcbh)
- **Manual / development:** download this repository, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
- Works in Chrome and other Chromium-based browsers that support Manifest V3.

> Free public proxies are third-party servers. GrizzlyProxy does not control their uptime, speed or logging. For anything sensitive, use your own trusted HTTPS or SOCKS5 proxy under **My Proxies**. GrizzlyProxy is a proxy tool, not a VPN.

## Privacy

- **No account, no sign-in, no telemetry, no analytics.**
- Your proxies, bypass list, per-domain rules, user-agent choice and settings are stored only in your browser (`chrome.storage.local`).
- The only network requests the extension makes are the ones its features need: checking your current IP (ipwho.is, with api.ipify.org as fallback), refreshing the free proxy list (grizzlyproxy.ovpnix.xyz, ProxyScrape and Geonode), and loading country flag images (flagcdn.com). Nothing about you is sent to the developer.
- Full details: [PRIVACY.md](PRIVACY.md)

## Permissions

| Permission | Why GrizzlyProxy needs it |
| --- | --- |
| `proxy` | Apply your chosen proxy, per-domain PAC routing and bypass list |
| `storage` | Save your proxies and settings locally on your device |
| `privacy` | WebRTC leak protection (IP handling policy) |
| `declarativeNetRequestWithHostAccess` | Apply your chosen User-Agent header on sites you visit (host access is required for header modification) |
| `cookies` | The cookie editor you control in the dashboard |
| `tabs` | List open tabs so you can assign per-domain proxy rules from a tab |
| `webRequest` + `webRequestAuthProvider` | Answer proxy username/password challenges automatically (auto-auth) |
| Host access (`<all_urls>`) + content scripts | Proxy routing, user-agent and GPS spoofing must work on whichever site you visit; the content scripts only apply your GPS-spoof setting |

## Development

Plain HTML, CSS and JavaScript — no build step.

```text
manifest.json                 Extension manifest (Manifest V3)
src/background/               Service worker: proxy/PAC routing, auto-auth, list refresh
src/popup/                    Toolbar popup
src/dashboard/                Full dashboard (proxies, tools, settings)
src/content/                  GPS-spoof content scripts
src/data/                     Country data, presets, fallback proxy list
src/lib/                      Shared validation, PAC generation, import parsing
icons/                        Extension icons
docs/                         Screenshots used in this README
```

Load the folder unpacked (see [Install](#install)), edit, then reload the extension on `chrome://extensions`.

## Support

- Website: [grizzlyproxy.ovpnix.xyz](https://grizzlyproxy.ovpnix.xyz)
- Email: [mail@sadiqtbh.dev](mailto:mail@sadiqtbh.dev)
- More free tools: [sadiqtbh.dev](https://sadiqtbh.dev)

## License

[MIT](LICENSE) © 2026 Yeasin Arafat Sadiq

## 👨‍💻 Developer & Attribution

- **Developed by:** Yeasin Arafat Sadiq
- **Official Website:** [grizzlyproxy.ovpnix.xyz](https://grizzlyproxy.ovpnix.xyz)
- **Developer Portfolio:** [www.sadiqtbh.dev](https://www.sadiqtbh.dev)
- **GitHub Profile:** [@sadiqtbh](https://github.com/sadiqtbh)
