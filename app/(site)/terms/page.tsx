import { LegalPage } from "@/components/site/legal-page";
import { contact } from "@/components/site/nav";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Terms", description: "How Paulssketches works for visitors, buyers and artists.", path: "/terms" });

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="28 December 2026"
      intro="Paulssketches is a shared gallery for Basotho visual artists and craftspeople. These terms explain how the site works for visitors, buyers and artists."
    >
      <section>
        <h2>Using the gallery</h2>
        <p>
          Anyone can explore the 3D gallery, the collection and artist profiles. Please be respectful in the messages you
          send through the site.
        </p>
      </section>

      <section>
        <h2>The artwork belongs to the artists</h2>
        <p>
          Every image on Paulssketches belongs to the artist who made the work. Don’t copy, print, sell or reuse an image
          without that artist’s permission.
        </p>
      </section>

      <section id="submissions" className="scroll-mt-24">
        <h2>How submissions work</h2>
        <ul>
          <li>Artists create an account and complete their profile. The gallery reviews each new profile before it appears in the artists directory.</li>
          <li>Once approved, artists can submit artwork from their studio. Only submit work you made or have the right to show.</li>
          <li>Every submission is reviewed by a gallery administrator, who decides whether to publish it and where it hangs in the 3D gallery.</li>
          <li>The gallery may decline a submission, or remove published work, if it breaks these terms.</li>
          <li>Artists can change an artwork’s status (available, reserved, sold) or delete it from their studio at any time.</li>
        </ul>
      </section>

      <section>
        <h2>Buying artwork</h2>
        <p>
          Paulssketches doesn’t take payments. When you send an enquiry, the artist or the gallery replies to arrange
          price, payment and delivery with you directly. Prices are set by the artists.
        </p>
      </section>

      <section>
        <h2>Questions</h2>
        <p>
          Email <a className="text-foreground underline underline-offset-4" href={"mailto:" + contact.email}>{contact.email}</a> or
          call or WhatsApp {contact.phoneDisplay}.
        </p>
      </section>
    </LegalPage>
  );
}
