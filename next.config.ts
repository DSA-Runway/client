import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Sign-in is Google only: the old password screens lead to the one that is left. */
  redirects: async () => [
    { source: "/signup", destination: "/login", permanent: false },
    { source: "/forgot-password", destination: "/login", permanent: false },
  ],
  /**
   * The authored lesson content lives in Markdown under src/content and is read
   * at runtime with fs (see src/content/registry.ts). Next's tracer cannot see
   * those reads, so the files are listed here explicitly or they would be
   * missing from a production build.
   */
  outputFileTracingIncludes: {
    "/api/content/[id]": ["./src/content/**/*.md"],
    "/lesson/[id]": ["./src/content/**/*.md"],
  },
};

export default nextConfig;
