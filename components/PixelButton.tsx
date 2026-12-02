import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type PixelButtonVariant = "primary" | "world" | "secondary" | "gold";

const cls = (variant: PixelButtonVariant, className?: string) =>
  ["pbtn", `pbtn-${variant}`, className ?? ""].filter(Boolean).join(" ");

/** Square, pixel-font button. Renders a link when given `href`, otherwise a real <button>. */
export function PixelButton({
  href,
  variant = "primary",
  className,
  children,
  ...rest
}: {
  href?: string;
  variant?: PixelButtonVariant;
  className?: string;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  if (href) {
    return (
      <Link href={href} className={cls(variant, className)}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls(variant, className)} {...rest}>
      {children}
    </button>
  );
}
