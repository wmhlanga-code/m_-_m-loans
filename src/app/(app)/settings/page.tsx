import { saveSettings } from "../actions";
import { getDefaultRateBp } from "@/lib/data";
import { bpToPercentInput } from "@/lib/rate";
import { SettingsForm } from "@/components/settings-form";
import { buttonClass, Card, CardTitle, PageHeader } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const rateBp = await getDefaultRateBp();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-2xl space-y-6">
        <Card>
          <CardTitle>Interest</CardTitle>
          <div className="p-4 sm:p-5">
            <SettingsForm action={saveSettings} rate={bpToPercentInput(rateBp)} />
          </div>
        </Card>
        <Card>
          <CardTitle>Export</CardTitle>
          <div className="space-y-3 p-4 sm:p-5">
            <p className="text-sm text-muted">Download CSV files for Excel or Google Sheets. Amounts are in rands (ZAR).</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a href="/api/export/loans" className={buttonClass.secondary} download>Download loans CSV</a>
              <a href="/api/export/payments" className={buttonClass.secondary} download>Download payments CSV</a>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
