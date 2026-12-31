import { AdminPage } from "@/components/admin/admin-page";
import { EnquiriesView } from "@/components/admin/enquiries-view";
import { requireAdmin } from "@/lib/admin/session";
import { dated } from "@/lib/dates";
import { db } from "@/lib/db";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Enquiries");

export default async function EnquiriesPage() {
  await requireAdmin();
  const enquiries = await db().inquiries.findMany({
    select: { id: true, kind: true, name: true, email: true, message: true, details: true, state: true, created_at: true, artwork: { select: { title: true, slug: true } } },
    orderBy: { created_at: "desc" },
    take: 300,
  });
  return (
    <AdminPage title="Enquiries" description="Questions about pieces, commissions and anything else people have asked.">
      <EnquiriesView enquiries={enquiries.map(dated).map(({ artwork, details, ...enquiry }) => ({ ...enquiry, details: details as Record<string, unknown> | null, work: artwork }))} />
    </AdminPage>
  );
}
