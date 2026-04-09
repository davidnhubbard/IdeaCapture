"use client";

import { UserDashboardView } from "@/components/dashboard/user-dashboard-view";
import { useUserDashboard } from "@/hooks/use-user-dashboard";

export default function HomePage() {
  const dashboard = useUserDashboard();
  return <UserDashboardView {...dashboard} />;
}
