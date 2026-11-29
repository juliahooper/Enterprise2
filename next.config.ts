import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The review API reads content/*.md at runtime (section index, "Edit source"),
  // so the markdown has to ship with the serverless functions.
  outputFileTracingIncludes: {
    "/api/**": ["./content/**/*.md"],
  },
};

export default nextConfig;
