/** @type {import('next').NextConfig} */
const backendTarget =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:8000';

const nextConfig = {
  output: 'standalone',
  skipTrailingSlashRedirect: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendTarget}/api/:path*`,
      },
      {
        source: '/resource/api/:path*',
        destination: `${backendTarget}/resource/api/:path*`,
      },
      {
        source: '/academic/api/:path*',
        destination: `${backendTarget}/academic/api/:path*`,
      },
      {
        source: '/Genai/api/:path*',
        destination: `${backendTarget}/Genai/api/:path*`,
      },
      {
        source: '/notice/api/:path*',
        destination: `${backendTarget}/notice/api/:path*`,
      },
    ];
  },
  images: {
    domains: ['localhost'],
  },
};

module.exports = nextConfig;
