import type { NextConfig } from 'next';
const nextConfig: NextConfig = { reactStrictMode:true, poweredByHeader:false, serverExternalPackages:['pdfkit','sharp'] };
export default nextConfig;
