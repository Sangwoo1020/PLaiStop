import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 차 모델과 해독기는 바뀌지 않는 파일이다. 모델을 바꿀 때는 주소의 v를 올린다.
  async headers() {
    const forever = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [
      { source: "/models/:path*", headers: forever },
      { source: "/draco/:path*", headers: forever },
      { source: "/poster.jpg", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
};

export default nextConfig;
