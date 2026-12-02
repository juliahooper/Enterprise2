import type { ElementType, ReactNode } from "react";

/** A panel with stepped pixel corners (box-shadow, no border-radius). */
export function PixelBox({
  as: Tag = "div",
  deep = false,
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  deep?: boolean;
  className?: string;
  children: ReactNode;
  [attr: string]: unknown;
}) {
  return (
    <Tag className={["pbx", deep ? "pbx-deep" : "", className ?? ""].filter(Boolean).join(" ")} {...rest}>
      {children}
    </Tag>
  );
}
