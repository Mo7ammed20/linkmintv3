import { AdminAds } from "@/components/admin/admin-ads";
import { AdminAdblock } from "@/components/admin/admin-adblock";
import { Separator } from "@/components/ui/separator";

export default function AdminAdsPage() {
  return (
    <div className="space-y-8">
      <AdminAds />
      <Separator />
      <AdminAdblock />
    </div>
  );
}
