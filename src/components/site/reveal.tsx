import type { ReactNode } from "react";

/** Shared marketing wrapper. Content stays visible during SSR and reduced motion. */
export function Reveal({ children, className }: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return <div className={className}>{children}</div>;
}
