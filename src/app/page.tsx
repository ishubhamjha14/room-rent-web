import { LandingClient } from "@/components/LandingClient";
import { isAdminAuthenticated } from "@/lib/auth";
import { getSettings, getStorageMode } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, session] = await Promise.all([getSettings(), isAdminAuthenticated()]);

  return (
    <LandingClient
      propertyName={settings.property_name}
      ownerName={settings.owner_name}
      mode={getStorageMode()}
      initialAdminAuth={session.authenticated}
    />
  );
}
