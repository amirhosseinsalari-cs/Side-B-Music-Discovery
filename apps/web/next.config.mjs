import path from "node:path";
export default {
  devIndicators: false,
  transpilePackages: ["@mood/contracts"],
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
  experimental: { cpus: 2 },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination:
          (process.env.INTERNAL_API || "http://127.0.0.1:4000") + "/api/:path*",
      },
    ];
  },
};
