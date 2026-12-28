import { ViewTransition } from "react";

/**
 * 화면을 옮길 때마다 새로 그려지는 틀. 나가는 화면은 지나쳐 가듯 왼쪽으로 빠지고,
 * 들어오는 화면은 오른쪽에서 들어온다. 되돌아가는 링크(nav-back)는 반대 방향이다.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-back": "page-in-back", default: "page-in" }}
      exit={{ "nav-back": "page-out-back", default: "page-out" }}
      default="none"
    >
      <div className="page">{children}</div>
    </ViewTransition>
  );
}
