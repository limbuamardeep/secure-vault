import { SessionGate } from "@/components/SessionGate";
import { UrlCheckerPage } from "@/components/UrlCheckerPage";

export default function UrlCheckerRoute() {
  return <SessionGate page="url-checker"><UrlCheckerPage /></SessionGate>;
}
