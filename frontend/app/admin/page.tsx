import { SessionGate } from "@/components/SessionGate";
import { AdminPage } from "@/components/AdminPage";

export default function AdminRoute() {
  return <SessionGate page="admin"><AdminPage /></SessionGate>;
}
