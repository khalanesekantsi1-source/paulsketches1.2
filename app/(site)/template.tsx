import { ViewTransition } from "react";

/** Each page fades and rises into place as the last one leaves. The header stays put. */
export default function SiteTemplate({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
