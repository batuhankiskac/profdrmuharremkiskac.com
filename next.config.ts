import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "object-src 'none'",
      `script-src 'self' 'unsafe-inline'${
        process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
      } https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://firebasestorage.googleapis.com https://storage.googleapis.com https://img.youtube.com https://i.ytimg.com https://www.google.com https://www.google.com.tr https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
      "font-src 'self' data:",
      "connect-src 'self' https://*.google.com https://*.google.com.tr https://*.googleapis.com https://*.doubleclick.net https://*.googleadservices.com https://pagead2.googlesyndication.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
      "frame-src https://www.google.com https://www.youtube-nocookie.com https://td.doubleclick.net",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

// Storage indirme bağlantıları yalnız projenin kendi bucket'ını kullanır.
// Bucket build anında bilinmiyorsa geniş (eski) desen korunur.
const storageBucket =
  process.env.FIREBASE_STORAGE_BUCKET ||
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
const firebaseStoragePathname = storageBucket
  ? `/v0/b/${storageBucket}/o/**`
  : "/v0/b/**";

// Firestore id -> slug for services created before slug URLs (2026-12-10).
const legacyServiceIds: Record<string, string> = {
  DggI1POZYRRmqpMFrPVt: "saglikli-kilo-verme-ve-obesite-tedavisi",
  DiXyIhVozF6zf8eJ8vyu: "iv-intravenoz-damar-ici-tedaviler-ve-medikal-destek",
  J9PgUdycJj9Rqvd79ANf: "fonksiyonel-tip",
  OFX7H6zumKp13ITVhEZ1: "ozon-tedavisi-ozonterapi",
  POFuMnkkOMixF4GL3haM: "tip-2-diyabet-tani-takip-ve-tedavisi",
  Pir79a9tIVMk0JvJGXEu: "noralterapi",
  S79pGMurn2NFl9d2Wtod: "kupa-tedavisi-hacamat-bilimsel-ve-guvenli-uygulama",
  V9K08Ylxc3FrXdab4pmY: "kinezyoloji-uygulamali-kinezyoloji",
  WNO5vT4tymoIWie5hRI0: "sac-dokulmesi-tedavisi-butuncul-yaklasim",
  ZSHELufeWRWN1CicdKrg: "biorezonans",
  hHRl6PiHlImXoFOvLbhC: "tip-1-diyabet-takip-ve-tedavisi-insulin-pompasi-cgm-sensorler",
  kWozIGvHh6jZPaDH7tVT: "tiroid-hastaliklari-tani-takip-ve-tedavisi",
  mUo3vbQdYbKE177H8kIU: "prp-ve-cgf-trombositten-zengin-plazma-ve-konsantre-buyume-faktoru",
  rpObWbwxTGJwIvUJxklj: "sibo-ince-bagirsakta-asiri-bakteri-cogalmasi-tani-ve-yonetimi-sibo-testi",
  wzYLJfiuz3WLHKyJG9UP: "dahili-hastaliklarin-ic-hastaliklari-tani-ve-tedavisi",
};

const nextConfig: NextConfig = {
  // Sunucu teknolojisini "x-powered-by" başlığıyla duyurmaz.
  poweredByHeader: false,
  // Keeps 404 pages of made-up addresses off the disk (see the file).
  cacheHandler: path.resolve(__dirname, "cache-handler.mjs"),
  // Üst dizindeki lockfile'ın Turbopack kökünü yanlış seçmesini önler.
  turbopack: {
    root: path.resolve(__dirname),
  },
  experimental: {
    // Hostinger 64 çekirdekli; varsayılan (çekirdek-1) build işçisi hesabın
    // işlem sınırını (120) tek başına doldurur.
    cpus: 1,
    inlineCss: true,
    serverActions: {
      // Görseller 5 MB'a kadar yüklenebilir; multipart ek yükü için pay bırakılır.
      bodySizeLimit: "6mb",
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        pathname: firebaseStoragePathname,
      },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
  // www alan adı ikinci bir kopya site olarak dizine girmesin.
  async redirects() {
    return [
      // Search Console 404: eski site/dil adresleri ilgili sayfaya taşınır.
      // Eski WordPress adresleri (Search Console 404): Türkçe harf yüzde-kodlu gelir, desen ASCII kısımla eşler.
      { source: "/:old(Hakk.{1,8}mda)", destination: "/hakkinda", permanent: true },
      { source: "/:old(Fonksiyonel-T.{1,8}p)", destination: "/hizmetler/fonksiyonel-tip", permanent: true },
      { source: "/Metabolik-Sendrom", destination: "/makaleler/metabolik-saglik-rehberi-ile-dengeli-yasam", permanent: true },
      { source: "/:old(Tansiyon-.*)", destination: "/hizmetler/dahili-hastaliklarin-ic-hastaliklari-tani-ve-tedavisi", permanent: true },
      // The same article was published twice; the second copy (2026-12-20) was
      // taken down and its slug and id addresses lead to the first one.
      {
        source: "/makaleler/:copy(insulin-direnci-vaka-ornegi-ve-tedavi-plani-2|aYCb5vZ6mkCeCzvwCQID)",
        destination: "/makaleler/insulin-direnci-vaka-ornegi-ve-tedavi-plani",
        permanent: true,
      },
      // Old /hizmetler/<firestore-id> URLs, still used as Google Ads final URLs
      // and sitelinks. The page-level permanentRedirect drops the query string
      // (gclid, gad_campaignid), so ad visits lost their attribution; config
      // redirects keep the query string.
      ...Object.entries(legacyServiceIds).map(([id, slug]) => ({
        source: `/hizmetler/${id}`,
        destination: `/hizmetler/${slug}`,
        permanent: true,
      })),
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.profdrmuharremkiskac.com" }],
        destination: "https://profdrmuharremkiskac.com/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // RSC yanıtları (istemci gezinmesi ve prefetch) CDN'de saklanmasın; CDN
      // Vary: rsc'yi yok sayabildiği için HTML ile karışabilir.
      {
        source: "/(.*)",
        has: [{ type: "header", key: "rsc" }],
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
