/** @type {import('next').NextConfig} */
const nextConfig = {
	output: 'standalone', // generate minimal server for runtime dynamic routes
	// Disable built-in image optimization to avoid requiring sharp in minimal containers
	images: { unoptimized: true },
	trailingSlash: false,
};

export default nextConfig;
