import type { Metadata } from "next";
import AnalyticsConsent from "@/components/AnalyticsConsent";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NotFoundContent from "@/components/NotFoundContent";
import { CONSENT_DEFAULT_SCRIPT } from "@/lib/consent";
import { NOT_FOUND_METADATA } from "@/lib/metadata";

// Rendered again from time to time: the footer shows the current year.
export const revalidate = 300;

export const metadata: Metadata = NOT_FOUND_METADATA;

// Eşleşmeyen URL'ler (site) düzenine girmez; başlık, alt bilgi ve
// çerez tercihleri burada eklenir.
export default function RootNotFound() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULT_SCRIPT }} />
      <Header />
      <NotFoundContent />
      <Footer />
      <AnalyticsConsent />
    </>
  );
}
