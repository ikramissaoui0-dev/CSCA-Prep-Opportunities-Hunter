import type { Metadata } from "next";
import { ContactForm } from "./contact-form";
import { breadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Contact — CSCAprepa",
  description: "Contact the CSCAprepa team about Premium access, billing, or your account.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-lg space-y-8 px-6 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Contact us</h1>
        <p className="mt-3 text-muted-foreground">Questions about CSCAprepa, billing, or your account? Send us a message.</p>
      </div>

      <ContactForm />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd({ name: "Contact", path: "/contact" })) }} />
    </div>
  );
}
