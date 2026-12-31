import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // 배포는 서버에서 빌드하지 않고 이 묶음(.next/standalone)만 올려 실행한다. deploy/build.sh
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // 공유 그림을 그릴 때 읽는 글꼴 파일을 배포 묶음에 넣는다.
  outputFileTracingIncludes: { "/compare/[size]/[pair]/opengraph-image": ["./src/assets/og/*.ttf"] },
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
