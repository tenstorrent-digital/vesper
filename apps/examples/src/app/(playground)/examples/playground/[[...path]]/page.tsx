import Playground from "@/playground/main";

// prerender the app's home, and show the app at any path below it too
export function generateStaticParams() {
  return [{ path: [] }];
}

export default function Page() {
  return <Playground />;
}
