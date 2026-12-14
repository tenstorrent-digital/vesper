"use client";

import type { ComponentProps, ReactNode } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SocialGitHub, Tenstorrent } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { type getSidebarData } from "@/lib/filesystem/docs";
import { convertKebabToTitleCase } from "@/lib/filesystem/utils";
import { cn } from "@/lib/tailwind/cn";

type SidebarPage = ReturnType<
  typeof getSidebarData
>["items"][number]["pages"][number];

/**
 * pages that are app routes rather than docs, listed after the doc whose
 * `href` they follow
 */
const APP_PAGES: { after: string; page: SidebarPage }[] = [
  { after: "/getting-started", page: { href: "/examples", title: "Examples" } },
];

const withAppPages = (pages: SidebarPage[]) =>
  pages.flatMap((page) => [
    page,
    ...APP_PAGES.filter(({ after }) => after === page.href).map(
      (appPage) => appPage.page,
    ),
  ]);

export function Sidebar({ data }: { data: ReturnType<typeof getSidebarData> }) {
  const pathname = usePathname();

  return (
    <nav
      id="sidebar"
      aria-label="Sidebar"
      className={cn(
        "p-vesper-4 w-full overflow-auto md:h-(--below-nav-height) md:w-[12.5rem]",
        "scroll-mt-(--nav-scroll-margin) md:sticky md:top-(--nav-height)",
        "flex flex-col gap-vesper-4",
        "outline-none focus-visible:shadow-vesper-focus-ring",
      )}
    >
      {data.items.map(({ name, title, pages }) => (
        <div
          key={name ?? "ungrouped"}
          className="gap-vesper-micro flex flex-col"
        >
          {title && (
            <Typography
              as="span"
              variant="label-xs-mono"
              className="p-vesper-2 text-vesper-text-tertiary uppercase"
            >
              {title}
            </Typography>
          )}
          {withAppPages(pages).map(({ href, title }) => (
            <SidebarLink key={href} href={href} active={pathname === href}>
              {title ?? convertKebabToTitleCase(href.split("/").pop() ?? "")}
            </SidebarLink>
          ))}
        </div>
      ))}
      <div className="flex flex-col gap-px">
        <SidebarLink href="https://github.com/tenstorrent-digital/vesper">
          <SocialGitHub className="size-5" />
          GitHub
        </SidebarLink>
        <SidebarLink
          href="https://www.npmjs.com/package/@tenstorrent/vesper"
          ariaLabel={`npm (version ${data.packageJson.version})`}
        >
          <NPMIcon className="size-5" />
          {data.packageJson.version}
        </SidebarLink>
      </div>
      <SidebarLink href="https://tenstorrent.com">
        <Tenstorrent className="size-4.5" />
        Tenstorrent
      </SidebarLink>
      <Typography
        className="mt-vesper-8 p-vesper-2 rounded-vesper-2 hover:bg-vesper-background-tertiary block md:hidden"
        as="a"
        href="#"
        variant="label-md-bold"
      >
        Back to Top ↑
      </Typography>
    </nav>
  );
}

function NPMIcon(props: ComponentProps<"svg">) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M20 4V20H4V4H20ZM7 7V17H12V9H15V17H17V7H7Z"
        fillRule="evenodd"
        clipRule="evenodd"
        fill="currentColor"
      />
    </svg>
  );
}

function SidebarLink({
  children,
  href,
  ariaLabel,
  active,
}: {
  children?: ReactNode;
  href: string;
  ariaLabel?: string;
  active?: boolean;
}) {
  const isExternal = href.startsWith("http");

  return (
    <Typography
      variant="label-md-bold"
      as={Link}
      key={href}
      href={href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
      data-active={active ? "" : undefined}
      className="shrink-0 flex items-center px-vesper-2 gap-vesper-2 h-vesper-8 rounded-vesper-2 hover:bg-vesper-background-tertiary data-active:bg-vesper-background-tertiary"
    >
      {children}
    </Typography>
  );
}
