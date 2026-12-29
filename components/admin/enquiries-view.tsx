"use client";

import Link from "next/link";
import { Mail } from "lucide-react";
import { Choice } from "@/components/site/choice";
import { InquiryDetails } from "@/components/site/inquiry-details";
import { buttonVariants } from "@/components/ui/button";
import { longDate } from "@/lib/dates";
import { Empty } from "./admin-page";
import { SectionTabs } from "./section-tabs";
import { useSave } from "./use-save";

export type Enquiry = {
  id: string;
  kind: string;
  name: string;
  email: string;
  message: string | null;
  details: Record<string, unknown> | null;
  state: string;
  created_at: string;
  work: { title: string; slug: string } | null;
};

const STATES = [
  { value: "new", label: "New", empty: "New enquiries appear here until you mark them as replied." },
  { value: "replied", label: "Replied", empty: "Enquiries you’ve answered are kept here." },
  { value: "closed", label: "Closed", empty: "Enquiries that need nothing more are kept here." },
];
const KINDS: Record<string, string> = { artwork: "Asked about a piece", commission: "Wants something made" };

export function EnquiriesView({ enquiries }: { enquiries: Enquiry[] }) {
  const { save, isBusy } = useSave();

  const move = (enquiry: Enquiry, state: string) =>
    save({
      key: enquiry.id,
      ask: (db) => db.from("inquiries").update({ state }).eq("id", enquiry.id).select("id").maybeSingle(),
      done: `Moved to ${STATES.find((each) => each.value === state)?.label}`,
      failed: "The enquiry wasn’t moved",
    });

  return (
    <SectionTabs
      sections={STATES.map(({ value, label, empty }) => {
        const own = enquiries.filter((enquiry) => enquiry.state === value);
        const content = own.length ? (
          <ul className="max-w-4xl space-y-4">
            {own.map((enquiry) => (
              <li key={enquiry.id} className="rounded-xl border bg-card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-xl wrap-anywhere">{enquiry.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {enquiry.work ? (
                        <>Asked about <Link href={"/artwork/" + enquiry.work.slug} className="text-foreground underline underline-offset-4">{enquiry.work.title}</Link></>
                      ) : (KINDS[enquiry.kind] ?? "Asked a question")}
                      , {longDate(enquiry.created_at)}
                    </p>
                  </div>
                  <Choice
                    aria-label={`State of ${enquiry.name}’s enquiry`}
                    value={enquiry.state}
                    onChange={(state) => state !== enquiry.state && move(enquiry, state)}
                    options={STATES}
                    disabled={isBusy}
                    className="w-28 shrink-0 bg-background data-[size=default]:h-10 md:data-[size=default]:h-8"
                  />
                </div>
                <p className="mt-3 max-w-prose leading-relaxed whitespace-pre-line wrap-anywhere">{enquiry.message || "No message included."}</p>
                <InquiryDetails details={enquiry.details} canOpenFiles />
                <a href={"mailto:" + enquiry.email} className={buttonVariants({ variant: "outline", className: "mt-4 h-10 max-w-full md:h-8" })}>
                  <Mail data-icon="inline-start" />
                  <span className="truncate">{enquiry.email}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing here">{empty}</Empty>
        );
        return { id: value, label, count: own.length, content };
      })}
    />
  );
}
