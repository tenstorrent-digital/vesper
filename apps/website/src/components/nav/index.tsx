import Link from "next/link";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Menu, Tenstorrent } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { Search } from "@/components/search/search";
import { BASE_URL } from "@/lib/constants";
import { getPageTitles } from "@/lib/filesystem/docs";
import { SEARCH_API_PATH } from "@/lib/search/engine";
import { getSearchRecords } from "@/lib/search/records";
import { toTitleOnlyRecord } from "@/lib/search/types";

import { Breadcrumbs } from "./breadcrumbs";

import "@/lib/style/css/globals.css";

export function Nav() {
  return (
    <nav
      aria-label="Main Navigation"
      className="border-vesper-border-tertiary bg-vesper-background-primary sticky top-0 z-20 h-(--nav-height) shrink-0 border-b"
    >
      <div className="px-vesper-4 mx-auto flex h-full w-full max-w-7xl items-center">
        <div className="pr-vesper-4 pl-vesper-1 md:w-[12.5rem]">
          <Typography
            as={Link}
            href="/"
            variant="heading-sm"
            aria-label="Go to Vesper documentation homepage"
            className="gap-vesper-2 pb-vesper-half flex h-full w-fit items-center"
          >
            <Tenstorrent width={24} color="var(--vesper-color-teal-500)" />
            Vesper
          </Typography>
        </div>
        <Breadcrumbs pageTitles={getPageTitles()} />
        <Search records={getSearchRecords().map(toTitleOnlyRecord)} />
        <IconButton
          aria-label="Scroll to documentation navigation"
          size="sm"
          variant="ghost"
          icon={<Menu />}
          as="a"
          href="#sidebar"
          className="ml-vesper-2 flex md:hidden"
        />
        <p className="sr-only">
          Are you an agent? Check out {BASE_URL + "/llms.txt"} for
          agent-friendly docs, or search them with{" "}
          {BASE_URL + SEARCH_API_PATH + "?q=your+query"}
        </p>
      </div>
    </nav>
  );
}
