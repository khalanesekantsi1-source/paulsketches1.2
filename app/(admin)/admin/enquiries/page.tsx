import { AdminPage, LoadProblem } from "@/components/admin/admin-page";
import { EnquiriesView, type Enquiry } from "@/components/admin/enquiries-view";
import { requireAdmin } from "@/lib/admin/session";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Enquiries");

export default async function EnquiriesPage() {
  const { db } = await requireAdmin();
  const [enquiries, works] = await Promise.all([
    db.from("inquiries").select("id,kind,name,email,message,details,state,created_at,artwork_id").order("created_at", { ascending: false }).limit(300),
    db.from("artworks").select("id,title,slug").limit(1000),
  ]);
  const byId = new Map((works.data ?? []).map((work) => [work.id, { title: work.title, slug: work.slug }]));
  return (
    <AdminPage title="Enquiries" description="Questions about pieces, commissions and anything else people have asked.">
      <LoadProblem errors={[enquiries, works].flatMap((answer) => answer.error?.message ?? [])} />
      <EnquiriesView enquiries={(enquiries.data ?? []).map((enquiry): Enquiry => ({ ...enquiry, work: byId.get(enquiry.artwork_id) ?? null }))} />
    </AdminPage>
  );
}
