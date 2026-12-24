import { SessionGate } from "@/components/SessionGate";
import { VaultPage } from "@/components/VaultPage";

export default function VaultRoute() {
  return <SessionGate page="vault"><VaultPage /></SessionGate>;
}
