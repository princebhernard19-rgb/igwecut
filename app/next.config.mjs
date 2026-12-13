const staticExport = process.env.CUTWELL_STATIC_EXPORT === '1';
const nextConfig = {
  reactStrictMode: false,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  ...(staticExport ? { output: 'export', trailingSlash: true } : {}),
};
export default nextConfig;
