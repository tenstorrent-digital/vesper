import Proof from "@/proof/main";

// prerender the app's home, and let its own router handle deep links
export function generateStaticParams() {
  return [{ path: [] }];
}

export default function Page() {
  return <Proof />;
}
