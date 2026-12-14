import type { NextConfig } from "next";

// Server Actions only accept requests whose Origin matches the host. When the
// site is reached through a gateway (the Netlify address that works where
// *.vercel.app is blocked), the public address differs from the Vercel host,
// so it is allowed here. It comes from NEXTAUTH_URL / AUTH_URL at build time,
// plus any hosts listed in EXTRA_ORIGINS (comma separated).
function publicHosts(): string[] {
  const values = [
    process.env.NEXTAUTH_URL,
    process.env.AUTH_URL,
    ...(process.env.EXTRA_ORIGINS ?? "").split(","),
  ];
  const hosts = new Set<string>();
  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    try {
      hosts.add(new URL(trimmed).host);
    } catch {
      hosts.add(trimmed);
    }
  }
  return [...hosts];
}

const nextConfig: NextConfig = {
  reactCompiler: true,
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    serverActions: {
      allowedOrigins: publicHosts(),
    },
  },
};

export default nextConfig;
