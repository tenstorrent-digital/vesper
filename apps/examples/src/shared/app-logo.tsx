import type { ComponentProps, ReactNode } from "react";

import { Tenstorrent } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

/**
 * The app's logo lockup, shared by every example: its 24px mark and,
 * optionally, its name. It links to the app's home.
 *
 * Put it in the logo row: 56px tall, with the mark 20px from the left edge
 * (see `LogoRow`).
 *
 * @param {string} props.name - The product's name, shown as the wordmark
 * @param {ReactNode} [props.mark] - (optional) The product's mark, a 24px icon @default <Tenstorrent />
 * @param {boolean} [props.showName] - (optional) Shows the name next to the mark @default true
 * @param {string} [props.href] - (optional) The app's home @default "/"
 *
 * Other props, like an `onClick` that keeps navigation inside an app's own
 * router, go to the link.
 *
 * @example
 * <AppLogo name="Sprout" mark={<SproutMark width={24} height={24} />} href="/examples/sprout" />
 */
const TENSTORRENT_MARK = <Tenstorrent width={24} height={24} />;

export function AppLogo({
  name,
  mark = TENSTORRENT_MARK,
  showName = true,
  href = "/",
  className = "",
  ...rest
}: {
  name: string;
  mark?: ReactNode;
  showName?: boolean;
  href?: string;
} & Omit<ComponentProps<"a">, "children" | "href">) {
  return (
    <Typography
      {...rest}
      as="a"
      href={href}
      variant="heading-sm"
      aria-label={showName ? undefined : name}
      className={`gap-vesper-2 text-vesper-text-primary flex w-fit shrink-0 items-center ${className}`}
    >
      <span aria-hidden className="text-vesper-teal-500 flex shrink-0">
        {mark}
      </span>
      {showName && name}
    </Typography>
  );
}

/**
 * The logo's row: 56px tall, with the mark 20px from the left edge.
 * It's the first row of a sidebar, or the left end of a header.
 *
 * @param {ReactNode} props.children - The `AppLogo`, and anything that shares its row
 * @param {string} [props.className] - (optional) Classes for the row
 */
export function LogoRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`h-vesper-14 px-vesper-5 flex shrink-0 items-center ${className}`}
    >
      {children}
    </div>
  );
}
