import type { NextConfig } from 'next'
const config: NextConfig = {
  distDir: process.env.NEXT_PUBLIC_DATA_MODE === 'demo' ? '.next-demo' : '.next',
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: { optimizePackageImports: ['@phosphor-icons/react'], cpus: 3 },
}
export default config
