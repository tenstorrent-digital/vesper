import Kiln from "@/kiln/main";

// prerender the page, and serve it at every path under it too
export function generateStaticParams() {
  return [{ path: [] }];
}

export default function Page() {
  return <Kiln />;
}
