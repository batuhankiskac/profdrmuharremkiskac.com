import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import ArrowIcon from "@/components/ArrowIcon";
import ArticleCard from "@/components/ArticleCard";
import ExternalLink from "@/components/ExternalLink";
import HomeServices from "@/components/home/HomeServices";
import bioData from "@/data/bio.json";
import contactData from "@/data/contact.json";
import { telHref, whatsappHref } from "@/lib/contact-links";
import { getArticles, getServices } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import buttonStyles from "@/styles/button.module.css";
import layoutStyles from "@/styles/layout.module.css";
import styles from "./page.module.css";

export const metadata = pageMetadata({
  title: "İç Hastalıkları Uzmanı Bakırköy | Prof. Dr. Muharrem Kıskaç",
  description:
    "Prof. Dr. Muharrem Kıskaç, Bakırköy'deki muayenehanesinde iç hastalıkları, diyabet, tiroid ve obezite tedavisinde bilimsel ve bütüncül yaklaşım sunar.",
  path: "/",
});

// Giriş şeridindeki üç çalışma alanı.
const FOCUS_AREAS = [
  { title: "İç Hastalıkları", label: "Erişkin sağlığında bütüncül değerlendirme" },
  { title: "Diyabet", label: "Kişiye özel tedavi ve düzenli takip" },
  { title: "Fonksiyonel Tıp", label: "Kök nedene odaklanan yaklaşım" },
];

const ARTICLE_LIMIT = 3;

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

export default async function Home() {
  const [services, articles] = await Promise.all([getServices(), getArticles()]);
  const latestArticles = articles.slice(0, ARTICLE_LIMIT);
  const { addressLocality, addressRegion } = contactData.addressParts;
  const [firstBioParagraph] = bioData.bio_paragraphs;

  return (
    <main id="main-content" className={styles.main}>
      <section className={styles.hero}>
        <div className={styles.heroGrid}>
          <div className={styles.heroText}>
            <p className={layoutStyles.eyebrow} data-enter style={stagger(0)}>
              {bioData.title} · {addressLocality}, {addressRegion}
            </p>
            <h1 className={styles.heroTitle} data-enter style={stagger(1)}>
              Sağlıklı Bir Yaşam İçin{" "}
              <em className={styles.heroEm}>Bütüncül Yaklaşım</em>
            </h1>
            <p className={layoutStyles.lead} data-enter style={stagger(2)}>
              İç hastalıkları, diyabet ve fonksiyonel tıp alanında bilimsel ve
              kişiye özel yaklaşımlarla sağlığınızı korumanıza destek olmayı
              hedefliyoruz.
            </p>
            <div className={styles.ctas} data-enter style={stagger(3)}>
              <a href={telHref} className={styles.primaryCta}>
                <PhoneIcon />
                Hemen Ara · {contactData.phone}
              </a>
              <a
                href={whatsappHref()}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.ghostCta}
              >
                WhatsApp&apos;tan Yazın
                <span className="sr-only"> (yeni sekmede açılır)</span>
              </a>
              <Link href="/hakkinda" className={styles.textCta}>
                Hakkımda
                <ArrowIcon className={buttonStyles.icon} />
              </Link>
            </div>
            <p className={styles.ctaNote} data-enter style={stagger(3)}>
              {addressLocality}, {addressRegion} · Randevu ile hasta kabul
              edilir.
            </p>
            <ul className={styles.focusAreas} data-enter style={stagger(4)}>
              {FOCUS_AREAS.map((area) => (
                <li key={area.title} className={styles.focusArea}>
                  <span className={styles.focusTitle}>{area.title}</span>
                  <span className={styles.focusLabel}>{area.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.visual}>
            <div className={styles.frame} data-enter="mask" style={stagger(1)}>
              <Image
                src="/images/profile.jpg"
                alt={bioData.name}
                fill
                preload
                fetchPriority="high"
                sizes="(max-width: 899px) 100vw, 40vw"
                className={styles.frameImage}
              />
            </div>
            <div className={styles.idCard} data-enter="fade" style={stagger(5)}>
              <p className={styles.idName}>{bioData.name}</p>
              <p className={styles.idTitle}>{bioData.title}</p>
            </div>
          </div>
        </div>
      </section>

      {services.length > 0 && <HomeServices services={services} />}

      <section
        className={`${layoutStyles.section} ${styles.about}`}
        aria-labelledby="home-about-title"
      >
        <div className={styles.aboutGrid}>
          <div className={styles.aboutMedia} data-reveal="scale">
            <Image
              src="/images/home-hero.avif"
              alt={bioData.name}
              fill
              sizes="(max-width: 899px) 100vw, 40vw"
              className={styles.aboutImage}
            />
          </div>

          <div className={styles.aboutText}>
            <h2 id="home-about-title" className={layoutStyles.eyebrow} data-reveal>
              02 · Hakkında
            </h2>
            <p className={styles.statement} data-reveal style={stagger(1)}>
              {bioData.short_bio}
            </p>
            <p className={styles.body} data-reveal style={stagger(2)}>
              {firstBioParagraph}
            </p>
            <Link
              href="/hakkinda"
              className={buttonStyles.link}
              data-reveal
              style={stagger(3)}
            >
              Biyografinin tamamı
              <ArrowIcon className={buttonStyles.icon} />
            </Link>
          </div>
        </div>
      </section>

      {latestArticles.length > 0 && (
        <section
          className={layoutStyles.section}
          aria-labelledby="home-articles-title"
        >
          <div className={layoutStyles.container}>
            <div className={styles.sectionHead} data-reveal>
              <div className={styles.sectionTitle}>
                <span className={layoutStyles.eyebrow}>03</span>
                <h2 id="home-articles-title" className={layoutStyles.h2}>
                  Makaleler
                </h2>
              </div>
              <Link href="/makaleler" className={buttonStyles.link}>
                Tüm makaleler
                <ArrowIcon className={buttonStyles.icon} />
              </Link>
            </div>

            <div className={styles.articleGrid}>
              {/* Kartın reveal'ini ArticleCard yapar; çift animasyon olmasın. */}
              {latestArticles.map((article, index) => (
                <ArticleCard key={article.id} article={article} index={index} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        className={`${layoutStyles.dark} ${styles.videos}`}
        aria-labelledby="home-videos-title"
      >
        <div className={layoutStyles.container}>
          <div className={styles.videosContent}>
            <span className={layoutStyles.eyebrow} data-reveal>
              04 · Videolar
            </span>
            <h2
              id="home-videos-title"
              className={styles.videosTitle}
              data-reveal
              style={stagger(1)}
            >
              Videolar ve İçerikler
            </h2>
            <p className={styles.videosText} data-reveal style={stagger(2)}>
              Sağlıklı yaşam, beslenme ve hastalıklar hakkında detaylı bilgilere
              ulaşabileceğiniz videolarımıza göz atın.
            </p>
            <div className={styles.videosActions} data-reveal style={stagger(3)}>
              <Link href="/videolar" className={styles.lightCta}>
                Video Galerisine Git
                <ArrowIcon className={buttonStyles.icon} />
              </Link>
              <ExternalLink
                href={contactData.social.youtube}
                className={styles.ghostLightCta}
              >
                YouTube kanalı
                <ArrowIcon className={buttonStyles.icon} direction="up-right" />
              </ExternalLink>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
