import type { ReactNode } from "react";

/** Small coloured pill for a return type or tag. */
export const Badge = ({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: string;
}) => {
  const colors: Record<string, string> = {
    blue: "bg-accent-blue/10 text-accent-blue border-accent-blue/20",
    default: "bg-accent-purple/10 text-accent-purple border-accent-purple/20",
    green: "bg-accent-green/10 text-accent-green border-accent-green/20",
    muted: "bg-bg-tertiary text-text-muted border-border-secondary",
  };

  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[11px] leading-tight ${colors[variant] ?? colors.default}`}
    >
      {children}
    </span>
  );
};
