import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fila-saude/design", "@fila-saude/domain", "@fila-saude/schemas", "@fila-saude/ui"],
};

export default nextConfig;
