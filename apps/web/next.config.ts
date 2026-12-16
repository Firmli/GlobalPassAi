import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  // Framing, plugins, <base> and form targets are locked down. A nonce-based script policy is the next step (see docs/SECURITY.md).
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Development only: keeps the Next.js badge away from the sidebar's bottom-left corner.
  devIndicators: { position: 'bottom-left' },
  // Development only: lets a phone or another computer on the same network open the dev server. Without this Next.js blocks
  // its scripts for any address but localhost, the page shows but nothing can be clicked.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*', '172.17.*.*', '172.18.*.*', '172.19.*.*', '172.2*.*.*', '172.30.*.*', '172.31.*.*', '*.local'],
  // Uploads pass through the proxy. By default it keeps only the first 10 MB of a request, which cut larger files short
  // ("Unexpected end of form"). Keep this above MAX_UPLOAD_MB (at most 50) in the API.
  experimental: { proxyClientMaxBodySize: '52mb' },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
