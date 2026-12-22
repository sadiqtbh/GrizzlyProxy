// Country metadata with default coordinates for GPS spoofing
export const COUNTRIES = {
  US: { code: "US", name: "United States", lat: 37.0902, lng: -95.7129 },
  DE: { code: "DE", name: "Germany", lat: 51.1657, lng: 10.4515 },
  FR: { code: "FR", name: "France", lat: 46.2276, lng: 2.2137 },
  NL: { code: "NL", name: "Netherlands", lat: 52.1326, lng: 5.2913 },
  GB: { code: "GB", name: "United Kingdom", lat: 55.3781, lng: -3.436 },
  SG: { code: "SG", name: "Singapore", lat: 1.3521, lng: 103.8198 },
  JP: { code: "JP", name: "Japan", lat: 36.2048, lng: 138.2529 },
  AU: { code: "AU", name: "Australia", lat: -25.2744, lng: 133.7751 },
  CA: { code: "CA", name: "Canada", lat: 56.1304, lng: -106.3468 },
  BR: { code: "BR", name: "Brazil", lat: -14.235, lng: -51.9253 },
  IN: { code: "IN", name: "India", lat: 20.5937, lng: 78.9629 },
  VN: { code: "VN", name: "Viet Nam", lat: 14.0583, lng: 108.2772 },
  KR: { code: "KR", name: "South Korea", lat: 35.9078, lng: 127.7669 },
  IT: { code: "IT", name: "Italy", lat: 41.8719, lng: 12.5674 },
  ES: { code: "ES", name: "Spain", lat: 40.4637, lng: -3.7492 },
  PL: { code: "PL", name: "Poland", lat: 51.9194, lng: 19.1451 },
  ID: { code: "ID", name: "Indonesia", lat: -0.7893, lng: 113.9213 },
  HK: { code: "HK", name: "Hong Kong", lat: 22.3193, lng: 114.1694 },
  KW: { code: "KW", name: "Kuwait", lat: 29.3117, lng: 47.4818 },
  AE: { code: "AE", name: "United Arab Emirates", lat: 23.4241, lng: 53.8478 },
  SA: { code: "SA", name: "Saudi Arabia", lat: 23.8859, lng: 45.0792 },
  QA: { code: "QA", name: "Qatar", lat: 25.3548, lng: 51.1839 },
  BH: { code: "BH", name: "Bahrain", lat: 26.0667, lng: 50.5577 },
  OM: { code: "OM", name: "Oman", lat: 21.4735, lng: 55.9754 },
  EG: { code: "EG", name: "Egypt", lat: 26.8206, lng: 30.8025 },
  TR: { code: "TR", name: "Turkey", lat: 38.9637, lng: 35.2433 },
  RU: { code: "RU", name: "Russia", lat: 61.524, lng: 105.3188 },
  UA: { code: "UA", name: "Ukraine", lat: 48.3794, lng: 31.1656 },
  TH: { code: "TH", name: "Thailand", lat: 15.87, lng: 100.9925 },
  MY: { code: "MY", name: "Malaysia", lat: 4.2105, lng: 101.9758 },
  PH: { code: "PH", name: "Philippines", lat: 12.8797, lng: 121.774 },
  TW: { code: "TW", name: "Taiwan", lat: 23.6978, lng: 120.9605 },
  MX: { code: "MX", name: "Mexico", lat: 23.6345, lng: -102.5528 },
  AR: { code: "AR", name: "Argentina", lat: -38.4161, lng: -63.6167 },
  CL: { code: "CL", name: "Chile", lat: -35.6751, lng: -71.543 },
  CO: { code: "CO", name: "Colombia", lat: 4.5709, lng: -74.2973 },
  ZA: { code: "ZA", name: "South Africa", lat: -30.5595, lng: 22.9375 },
  RO: { code: "RO", name: "Romania", lat: 45.9432, lng: 24.9668 },
  CZ: { code: "CZ", name: "Czechia", lat: 49.8175, lng: 15.473 },
  CH: { code: "CH", name: "Switzerland", lat: 46.8182, lng: 8.2275 },
  SE: { code: "SE", name: "Sweden", lat: 60.1282, lng: 18.6435 },
  NO: { code: "NO", name: "Norway", lat: 60.472, lng: 8.4689 },
  FI: { code: "FI", name: "Finland", lat: 61.9241, lng: 25.7482 },
  AT: { code: "AT", name: "Austria", lat: 47.5162, lng: 14.5501 },
  BE: { code: "BE", name: "Belgium", lat: 50.5039, lng: 4.4699 },
  PT: { code: "PT", name: "Portugal", lat: 39.3999, lng: -8.2245 },
  IE: { code: "IE", name: "Ireland", lat: 53.1424, lng: -7.6921 },
  NZ: { code: "NZ", name: "New Zealand", lat: -40.9006, lng: 174.886 }
};

export function getFlagUrl(countryCode) {
  const code = String(countryCode || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === "XX") {
    return "";
  }
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
}

export function getFlagHtml(countryCode, size = 20) {
  const url = getFlagUrl(countryCode);
  if (!url) {
    return `<span class="flag-fallback" style="width:${size}px;height:${size}px;">🌐</span>`;
  }
  const code = countryCode.toUpperCase();
  return `<img class="flag-circle" src="${url}" alt="${code}" width="${size}" height="${size}" loading="lazy" />`;
}

export function getFlagEmoji(countryCode) {
  if (!/^[A-Za-z]{2}$/.test(String(countryCode || ""))) return "🌐";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// Curated fallback free proxy list grouped across countries
export const DEFAULT_FREE_PROXIES = [
  // United States
  { id: "us-1", country: "US", city: "Chicago", host: "146.70.228.82", port: 8080, protocol: "HTTP" },
  { id: "us-2", country: "US", city: "Oregon", host: "23.134.93.82", port: 8080, protocol: "HTTP" },
  { id: "us-3", country: "US", city: "Virginia", host: "130.195.212.66", port: 80, protocol: "HTTP" },
  { id: "us-4", country: "US", city: "Northern America", host: "169.197.83.34", port: 8080, protocol: "HTTP" },
  { id: "us-5", country: "US", city: "Northern America", host: "169.197.85.171", port: 8080, protocol: "HTTP" },
  { id: "us-6", country: "US", city: "Northern America", host: "169.197.86.50", port: 8080, protocol: "HTTP" },
  { id: "us-7", country: "US", city: "Northern America", host: "162.249.172.18", port: 8080, protocol: "HTTP" },
  { id: "us-8", country: "US", city: "Northern America", host: "169.197.85.170", port: 8080, protocol: "HTTP" },
  { id: "us-9", country: "US", city: "New York", host: "198.49.68.80", port: 80, protocol: "HTTP" },
  { id: "us-10", country: "US", city: "Dallas", host: "47.251.43.115", port: 33333, protocol: "HTTP" },
  { id: "us-11", country: "US", city: "Los Angeles", host: "104.207.40.233", port: 3128, protocol: "HTTP" },
  { id: "us-12", country: "US", city: "Miami", host: "38.154.227.167", port: 5868, protocol: "SOCKS5" },

  // Germany
  { id: "de-1", country: "DE", city: "Frankfurt", host: "49.12.235.70", port: 8081, protocol: "HTTP" },
  { id: "de-2", country: "DE", city: "Falkenstein", host: "116.203.28.43", port: 80, protocol: "HTTP" },
  { id: "de-3", country: "DE", city: "Nuremberg", host: "159.69.57.20", port: 8880, protocol: "HTTP" },
  { id: "de-4", country: "DE", city: "Berlin", host: "85.215.64.49", port: 80, protocol: "HTTP" },
  { id: "de-5", country: "DE", city: "Munich", host: "185.162.228.70", port: 80, protocol: "HTTP" },
  { id: "de-6", country: "DE", city: "Frankfurt", host: "46.4.96.137", port: 1080, protocol: "SOCKS5" },

  // France
  { id: "fr-1", country: "FR", city: "Paris", host: "51.159.115.233", port: 3128, protocol: "HTTP" },
  { id: "fr-2", country: "FR", city: "Gravelines", host: "51.75.147.33", port: 3128, protocol: "HTTP" },
  { id: "fr-3", country: "FR", city: "Strasbourg", host: "51.68.175.23", port: 80, protocol: "HTTP" },
  { id: "fr-4", country: "FR", city: "Roubaix", host: "137.74.65.101", port: 80, protocol: "HTTP" },
  { id: "fr-5", country: "FR", city: "Paris", host: "163.172.182.164", port: 3128, protocol: "HTTP" },
  { id: "fr-6", country: "FR", city: "Lyon", host: "54.37.207.55", port: 1080, protocol: "SOCKS5" },

  // Netherlands
  { id: "nl-1", country: "NL", city: "Amsterdam", host: "185.221.160.166", port: 80, protocol: "HTTP" },
  { id: "nl-2", country: "NL", city: "Haarlem", host: "45.87.253.204", port: 80, protocol: "HTTP" },
  { id: "nl-3", country: "NL", city: "Rotterdam", host: "194.36.88.241", port: 8080, protocol: "HTTP" },
  { id: "nl-4", country: "NL", city: "Amsterdam", host: "91.107.210.172", port: 80, protocol: "HTTP" },

  // United Kingdom
  { id: "gb-1", country: "GB", city: "London", host: "51.89.14.70", port: 80, protocol: "HTTP" },
  { id: "gb-2", country: "GB", city: "Manchester", host: "178.62.118.215", port: 3128, protocol: "HTTP" },
  { id: "gb-3", country: "GB", city: "London", host: "138.68.165.154", port: 8080, protocol: "HTTP" },
  { id: "gb-4", country: "GB", city: "Coventry", host: "51.142.192.42", port: 80, protocol: "HTTP" },

  // Singapore
  { id: "sg-1", country: "SG", city: "Singapore", host: "47.250.11.111", port: 8080, protocol: "HTTP" },
  { id: "sg-2", country: "SG", city: "Singapore", host: "8.219.97.248", port: 80, protocol: "HTTP" },
  { id: "sg-3", country: "SG", city: "Singapore", host: "128.199.202.122", port: 3128, protocol: "HTTP" },
  { id: "sg-4", country: "SG", city: "Singapore", host: "167.71.201.210", port: 8080, protocol: "HTTP" },

  // Japan
  { id: "jp-1", country: "JP", city: "Tokyo", host: "133.18.234.13", port: 80, protocol: "HTTP" },
  { id: "jp-2", country: "JP", city: "Osaka", host: "153.126.188.62", port: 3128, protocol: "HTTP" },
  { id: "jp-3", country: "JP", city: "Tokyo", host: "219.100.37.241", port: 8080, protocol: "HTTP" },

  // Australia
  { id: "au-1", country: "AU", city: "Sydney", host: "103.152.112.162", port: 80, protocol: "HTTP" },
  { id: "au-2", country: "AU", city: "Melbourne", host: "13.236.178.10", port: 8080, protocol: "HTTP" },
  { id: "au-3", country: "AU", city: "Brisbane", host: "203.24.103.178", port: 80, protocol: "HTTP" },

  // Canada
  { id: "ca-1", country: "CA", city: "Toronto", host: "158.69.74.88", port: 3128, protocol: "HTTP" },
  { id: "ca-2", country: "CA", city: "Montreal", host: "192.99.101.142", port: 80, protocol: "HTTP" },
  { id: "ca-3", country: "CA", city: "Beauharnois", host: "51.79.50.22", port: 9300, protocol: "SOCKS5" },

  // Brazil
  { id: "br-1", country: "BR", city: "São Paulo", host: "177.93.44.101", port: 999, protocol: "HTTP" },
  { id: "br-2", country: "BR", city: "Rio de Janeiro", host: "189.240.60.163", port: 9090, protocol: "HTTP" },
  { id: "br-3", country: "BR", city: "Curitiba", host: "191.242.192.209", port: 8080, protocol: "HTTP" },

  // India
  { id: "in-1", country: "IN", city: "Mumbai", host: "103.174.102.127", port: 80, protocol: "HTTP" },
  { id: "in-2", country: "IN", city: "Bengaluru", host: "103.155.14.15", port: 8080, protocol: "HTTP" },
  { id: "in-3", country: "IN", city: "New Delhi", host: "103.21.163.81", port: 6666, protocol: "HTTP" },

  // Viet Nam
  { id: "vn-1", country: "VN", city: "Ho Chi Minh", host: "14.241.182.126", port: 8080, protocol: "HTTP" },
  { id: "vn-2", country: "VN", city: "Hanoi", host: "113.160.132.195", port: 8080, protocol: "HTTP" },
  { id: "vn-3", country: "VN", city: "Da Nang", host: "171.244.142.177", port: 8080, protocol: "HTTP" },

  // South Korea
  { id: "kr-1", country: "KR", city: "Seoul", host: "121.169.46.116", port: 1090, protocol: "HTTP" },
  { id: "kr-2", country: "KR", city: "Seoul", host: "211.230.49.122", port: 3128, protocol: "HTTP" },

  // Italy
  { id: "it-1", country: "IT", city: "Milan", host: "185.220.101.34", port: 8080, protocol: "HTTP" },
  { id: "it-2", country: "IT", city: "Rome", host: "93.43.249.118", port: 80, protocol: "HTTP" },

  // Spain
  { id: "es-1", country: "ES", city: "Madrid", host: "88.26.219.166", port: 8080, protocol: "HTTP" },
  { id: "es-2", country: "ES", city: "Barcelona", host: "213.143.113.82", port: 80, protocol: "HTTP" }
];

export const USER_AGENT_PRESETS = [
  {
    id: "default",
    label: "Default Browser (No Spoofing)",
    value: ""
  },
  {
    id: "chrome-win",
    label: "Chrome 131 · Windows 11",
    value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  },
  {
    id: "chrome-mac",
    label: "Chrome 131 · macOS Sequoia",
    value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  },
  {
    id: "firefox-win",
    label: "Firefox 133 · Windows 11",
    value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"
  },
  {
    id: "safari-mac",
    label: "Safari 18 · macOS",
    value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"
  },
  {
    id: "iphone-ios",
    label: "Safari · iPhone (iOS 18)",
    value: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
  },
  {
    id: "android-chrome",
    label: "Chrome · Android 15",
    value: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
  },
  {
    id: "edge-win",
    label: "Microsoft Edge · Windows 11",
    value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
  }
];

export const DEFAULT_BYPASS_LIST = [
  "localhost",
  "127.0.0.1",
  "[::1]",
  "*.local",
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "*.ovpnix.xyz"
];
