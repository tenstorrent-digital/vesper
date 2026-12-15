"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ComponentProps, ComponentType } from "react";

import { SocialGitHub, Tenstorrent } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { type getSidebarData } from "@/lib/filesystem/docs";
import { convertKebabToTitleCase } from "@/lib/filesystem/utils";
import { cn } from "@/lib/tailwind/cn";

type ExternalLink = {
  icon: ComponentType<ComponentProps<"svg">>;
  text: string;
  href: string;
  ariaLabel?: string;
};

export function Sidebar({ data }: { data: ReturnType<typeof getSidebarData> }) {
  const pathname = usePathname();

  const externalLinks: ExternalLink[] = [
    {
      text: "GitHub",
      href: "https://github.com/tenstorrent-digital/vesper",
      icon: SocialGitHub,
    },
    {
      text: data.packageJson.version,
      href: "https://www.npmjs.com/package/@tenstorrent/vesper",
      icon: NPMIcon,
      ariaLabel: `npm (version ${data.packageJson.version})`,
    },
    {
      text: "Tenstorrent",
      href: "https://tenstorrent.com",
      icon: Tenstorrent,
    },
  ];

  return (
    <nav
      id="sidebar"
      aria-label="Sidebar"
      className={cn(
        "p-vesper-4 w-full overflow-auto md:h-(--below-nav-height) md:w-[12.5rem]",
        "scroll-mt-(--nav-scroll-margin) md:sticky md:top-(--nav-height)",
        "flex flex-col gap-vesper-4",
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
          {pages.map(({ href, title }) => (
            <Typography
              as={Link}
              href={href}
              data-active={pathname === href || undefined}
              aria-current={pathname === href ? "page" : undefined}
              key={href}
              className="p-vesper-2 rounded-vesper-2 hover:bg-vesper-background-tertiary data-active:bg-vesper-background-tertiary"
              variant="label-md-bold"
            >
              {title ?? convertKebabToTitleCase(href.split("/").pop() ?? "")}
            </Typography>
          ))}
        </div>
      ))}
      <div className="flex flex-col gap-px">
        {externalLinks.map(({ icon: Icon, href, text, ariaLabel }) => (
          <Typography
            variant="label-md-bold"
            as={Link}
            key={href}
            href={href}
            aria-label={ariaLabel}
            target="_blank"
            rel="noopener noreferrer"
            className="flex gap-vesper-1 items-center p-vesper-1 rounded-vesper-2 hover:bg-vesper-background-tertiary"
          >
            <Icon className="size-6" />
            <span>{text}</span>
          </Typography>
        ))}
      </div>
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
