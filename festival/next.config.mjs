export default {
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/screen",
        has: [{ type: "query", key: "preview", value: "1" }],
        destination: "/christmas",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};
