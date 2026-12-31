import { LegalPage } from "@/components/site/legal-page";
import { contact } from "@/components/site/nav";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Privacy", description: "What information Paulssketches keeps, why, and who can see it.", path: "/privacy" });

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="30 December 2026"
      intro="Paulssketches keeps only the information it needs to run the gallery, show artists’ work and pass enquiries between visitors and artists. This page explains what that is."
    >
      <section>
        <h2>If you visit the gallery</h2>
        <ul>
          <li>You can browse without an account.</li>
          <li>When you open an artwork in the 3D gallery, we count the view so artists can see how much interest their work gets. The count uses a random code stored in your browser, not your name or email.</li>
          <li>Words you type into the collection search are saved without anything that identifies you, so the gallery can see what people look for.</li>
        </ul>
      </section>

      <section>
        <h2>If you send an enquiry</h2>
        <p>
          We store the name, email address and message you send. They are shared only with the artist you contacted and the
          gallery administrators, so they can reply to you. They’re told by email, which includes your message.
        </p>
      </section>

      <section>
        <h2>If you have an artist account</h2>
        <ul>
          <li>We store your email address so you can sign in, and your password in a scrambled form that nobody can read back.</li>
          <li>While you’re signed in, we keep the internet address and browser you signed in with, to protect your account.</li>
          <li>Your profile (name, biography, district, art forms, website and Instagram links) is shown publicly once the gallery approves it.</li>
          <li>Artwork images and details you upload stay private until an administrator reviews and publishes them.</li>
          <li>Your email address is never shown publicly.</li>
        </ul>
      </section>

      <section>
        <h2>Cookies and offline use</h2>
        <p>
          Signing in uses cookies to keep you signed in. The site can also save a small offline page on your device so it
          still opens without a connection. We don’t use advertising cookies.
        </p>
      </section>

      <section>
        <h2>Where your information is kept</h2>
        <p>
          Accounts, artwork records, images and enquiries are stored with Supabase, the database service the site runs on,
          and access is restricted so people only see what they’re allowed to.
        </p>
        <p>
          Our emails, such as sign-in codes and news of an enquiry, are delivered by Resend. It sees the address each one
          goes to and what it says.
        </p>
      </section>

      <section>
        <h2>Changing or removing your information</h2>
        <p>
          Artists can edit their profile and delete their artworks from the studio at any time. To have an account or an
          enquiry removed, email <a className="text-foreground underline underline-offset-4" href={"mailto:" + contact.email}>{contact.email}</a> or
          call {contact.phoneDisplay}.
        </p>
      </section>
    </LegalPage>
  );
}
