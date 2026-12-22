# GrizzlyProxy — Privacy Policy

_Last updated: 22 December 2026_

GrizzlyProxy is a free Chrome extension by **Yeasin Arafat Sadiq**.
Website: https://grizzlyproxy.ovpnix.xyz · Support: mail@sadiqtbh.dev

## The short version

- **No account, no sign-in, no registration.**
- **No analytics, no telemetry, no tracking, no ads.**
- **Nothing you do is sent to the developer.** There is no GrizzlyProxy server collecting your data.
- Everything you save stays **in your own browser**.

## What is stored, and where

GrizzlyProxy stores the following only in your browser's local extension
storage (`chrome.storage.local`), on your device:

- Proxies you add or import (including any proxy username/password you enter,
  so auto-auth can sign you in to your own proxy)
- The cached free-proxy list
- Your active proxy, per-domain routing rules and bypass list
- Your user-agent choice, WebRTC-protection, GPS-spoof and auto-restore settings

This data never leaves your device unless you export it yourself using the
built-in JSON export. Uninstalling the extension deletes it. Treat exported
backup files as sensitive: they can contain your proxy passwords.

The cookie editor reads and changes cookies only when you use it in the
dashboard. Cookie values are shown to you locally and are not transmitted
anywhere by GrizzlyProxy.

## Network requests the extension makes

Only the requests its features need:

| Purpose | Service |
| --- | --- |
| Show your current IP, country and city | ipwho.is (fallback: api.ipify.org) |
| Refresh the free proxy list | grizzlyproxy.ovpnix.xyz, ProxyScrape (api.proxyscrape.com), Geonode (proxylist.geonode.com) |
| Country flag images in the popup/dashboard | flagcdn.com |

As with any network request, those services can see the IP address the request
comes from (which, when a proxy is connected, is the proxy's address). No
account identifiers, browsing history or personal data are attached.

## Proxies themselves

When you connect to a proxy, your browser traffic for the routed sites goes
through that proxy server. Free public proxies are third-party servers that
GrizzlyProxy does not operate or control; their operators may log traffic.
Do not send sensitive credentials through an untrusted public proxy — use your
own trusted HTTPS or SOCKS5 proxy for sensitive work. GrizzlyProxy is a proxy
tool, not a VPN.

## Permissions

Each permission exists for a feature you control: `proxy` (apply proxy/PAC
routing and bypass rules), `storage` (save settings locally), `privacy`
(WebRTC leak protection), `declarativeNetRequestWithHostAccess` (user-agent header on sites you visit),
`cookies` (cookie editor), `tabs` (assign per-domain rules from a tab), `webRequest` and
`webRequestAuthProvider` (proxy auto-auth), and host access with content
scripts on all sites (routing, user-agent and the optional GPS spoof must work
on whichever site you visit; the content scripts only apply your GPS-spoof
setting and do not read page content).

## Changes

If this policy changes, the updated version will be published in this
repository and on https://grizzlyproxy.ovpnix.xyz.

## Contact

Questions: **mail@sadiqtbh.dev**
