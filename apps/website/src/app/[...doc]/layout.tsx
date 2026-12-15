import type { ReactNode } from "react";

import { notFound } from "next/navigation";

import TableOfContents from "@/components/table-of-contents";
import { getDoc } from "@/lib/filesystem/docs";

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ doc: string[] }>;
}) {
  const { doc } = await params;
  const entry = getDoc(doc);
  if (!entry) notFound();

  return (
    <div className="flex items-start justify-between">
      <div className="flex min-w-0 flex-col">
        <main className="prose">{children}</main>
      </div>
      <TableOfContents items={entry.toc} />
    </div>
  );
}
