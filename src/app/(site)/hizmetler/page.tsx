import type { CSSProperties } from "react";
import PublicContentList from "@/components/PublicContentList";
import ServiceCard from "@/components/ServiceCard";
import { getServices } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import styles from "./page.module.css";

export const metadata = pageMetadata({
  title: "Hizmetlerimiz",
  description:
    "Diyabet, Hipertansiyon, Metabolik Sendrom ve Fonksiyonel Tıp hizmetlerimiz.",
  path: "/hizmetler",
});

// No Suspense boundary or loading.tsx: the page is prerendered, and a boundary
// would leave the list hidden for visitors without JavaScript. A segment-level
// loading.tsx would also break the 404 status of the detail pages.
export default function ServicesPage() {
  return (
    <main id="main-content" className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow} data-enter>
          Hizmetler
        </p>
        <h1
          className={styles.title}
          data-enter
          style={{ "--i": 1 } as CSSProperties}
        >
          Hizmetlerimiz
        </h1>
        <p
          className={styles.lead}
          data-enter
          style={{ "--i": 2 } as CSSProperties}
        >
          Modern tıp ve bütüncül yaklaşımlarla sağlığınız için kişiye özel
          hizmetler sunuyoruz.
        </p>
      </header>

      <div className={styles.body}>
        <section aria-label="Hizmet listesi">
          <PublicContentList
            load={getServices}
            emptyText="Hizmetlerimiz yakında eklenecektir."
            renderItem={(service, index) => (
              <ServiceCard service={service} index={index} />
            )}
          />
        </section>
      </div>
    </main>
  );
}
