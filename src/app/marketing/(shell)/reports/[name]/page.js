import ReportPage from '@/components/admin/marketing/ReportPage';
import { findReport } from '@/components/admin/marketing/reports';

// One detailed report (admin redesign S7.2). An unknown name shows the kit's
// "Report not found" state inside the shell; /marketing/reports/realtime is
// redirected to /marketing/real-time (next.config.mjs).
export async function generateMetadata({ params }) {
  const { name } = await params;
  return {
    title: findReport(name)?.t || 'Report not found',
    robots: { index: false, follow: false },
  };
}

export default async function MarketingReportRoute({ params }) {
  const { name } = await params;
  return <ReportPage name={name} />;
}
