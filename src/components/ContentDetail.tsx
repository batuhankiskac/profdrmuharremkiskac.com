import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import ReactMarkdown from "react-markdown";
import bioData from "@/data/bio.json";
import { sisterSiteFor } from "@/data/sister-sites";
import { formatDate } from "@/lib/format";
import {
  allowedImageSrc,
  citationParts,
  cleanCitation,
  EXTERNAL_LINK,
  sitePath,
} from "@/lib/markdown-media";
import { contentRehypeOptions, contentRemarkPlugins } from "@/lib/markdown-plugins";
import { contentUrlTransform } from "@/lib/markdown-url";
import { istanbulDayKey } from "@/lib/publish-schedule";
import { sisterLinks } from "@/lib/sister-links";
import { jsonLd } from "@/lib/schema";
import ContactActions from "./ContactActions";
import ExternalLink from "./ExternalLink";
import styles from "./ContentDetail.module.css";

interface ContentDetailProps {
  backHref: string;
  backLabel: string;
  // Başlığın üstündeki kısa etiket (ör. "Makale").
  eyebrow?: string;
  title: string;
  imageUrl?: string | null;
  imageAlt?: string;
  date?: string | null;
  // Gösterilen tarihten farklı bir günse "Son güncelleme" olarak yazılır.
  updatedAt?: string | null;
  // Yazar satırı (makalelerde hekim adı ve unvanı, hakkında sayfasına bağlı).
  showAuthor?: boolean;
  // Sayfaya özel JSON-LD (bkz. lib/schema.ts detailSchema).
  schema?: object;
  markdown: string;
  citations?: string[];
  // Contextual internal links shown under the article (related articles).
  related?: { href: string; title: string }[];
  // Heading of the related list ("İlgili Makaleler" or, on a service page,
  // the articles on that service's topic).
  relatedTitle?: string;
  // Makale sayfasında konunun hizmet sayfası.
  service?: { href: string; title: string } | null;
  // Service page: links to other service pages.
  moreServices?: { href: string; title: string }[];
  // Hizmet sayfası: başlık altında hızlı arama/WhatsApp satırı gösterilir ve
  // WhatsApp mesajına hizmet adı eklenir.
  isService?: boolean;
  // Makale gövdesinde kardeş sitelerin konusu geçtiği yerde o siteye bağlanır.
  linkSisters?: boolean;
}

const at = (i: number) => ({ "--i": i }) as CSSProperties;

export default function ContentDetail({
  backHref,
  backLabel,
  eyebrow,
  title,
  imageUrl,
  imageAlt = "",
  date,
  updatedAt,
  showAuthor = false,
  schema,
  markdown,
  citations = [],
  related = [],
  relatedTitle = "İlgili Makaleler",
  service = null,
  moreServices = [],
  isService = false,
  linkSisters = false,
}: ContentDetailProps) {
  // SIBO, ozon ve hacamat konularında ilgili uzman siteye bağlantı verilir.
  const sister = sisterSiteFor(title);
  const updated =
    date &&
    updatedAt &&
    istanbulDayKey(new Date(updatedAt)) !== istanbulDayKey(new Date(date))
      ? updatedAt
      : null;

  return (
    <main id="main-content" className={styles.page}>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}
        />
      )}
      <article>
        <header className={styles.header}>
          <Link
            href={backHref}
            className={styles.backLink}
            data-enter
            style={at(0)}
          >
            ← {backLabel}
          </Link>
          {eyebrow && (
            <p className={styles.eyebrow} data-enter style={at(1)}>
              {eyebrow}
            </p>
          )}
          <h1 className={styles.title} data-enter style={at(2)}>
            {title}
          </h1>
          {(date || showAuthor) && (
            <p className={styles.date} data-enter style={at(3)}>
              {showAuthor && (
                <>
                  <Link href="/hakkinda" rel="author" className={styles.author}>
                    {bioData.name}
                  </Link>
                  , {bioData.title}
                  {date && " · "}
                </>
              )}
              {date && <time dateTime={date}>{formatDate(date)}</time>}
              {updated && (
                <>
                  {" · Son güncelleme: "}
                  <time dateTime={updated}>{formatDate(updated)}</time>
                </>
              )}
            </p>
          )}
          {isService && (
            <div className={styles.contactRow} data-enter style={at(4)}>
              <ContactActions topic={title} />
            </div>
          )}
        </header>

        {imageUrl && (
          <div className={styles.media} data-reveal="mask">
            <Image
              src={imageUrl}
              alt={imageAlt}
              fill
              preload
              fetchPriority="high"
              sizes="(max-width: 1240px) 100vw, 1240px"
              className={styles.image}
            />
          </div>
        )}

        <div className={styles.column}>
          <div className={styles.prose}>
            <ReactMarkdown
              remarkPlugins={contentRemarkPlugins}
              remarkRehypeOptions={contentRehypeOptions}
              rehypePlugins={linkSisters ? [sisterLinks()] : []}
              urlTransform={contentUrlTransform}
              components={{
                // Sayfa başlığı zaten h1 olduğundan içerikteki h1'ler h2'ye indirilir.
                h1: ({ node, ...props }) => {
                  void node;
                  return <h2 {...props} />;
                },
                // react-markdown'ın verdiği `node` DOM'a aktarılmaz.
                a: ({ node, href, children, ...props }) => {
                  void node;
                  // Kardeş site bağlantısı: aynı sahip, normal rel, aynı sekme.
                  if ("data-sister-link" in props) {
                    return (
                      <a href={href} {...props}>
                        {children}
                      </a>
                    );
                  }
                  const internal = href ? sitePath(href) : null;
                  if (internal) {
                    return (
                      <Link href={internal} {...props}>
                        {children}
                      </Link>
                    );
                  }
                  if (href && EXTERNAL_LINK.test(href)) {
                    return (
                      <ExternalLink href={href} {...props}>
                        {children}
                      </ExternalLink>
                    );
                  }
                  return (
                    <a href={href} {...props}>
                      {children}
                    </a>
                  );
                },
                // Görseller tembel yüklenir ve yalnız izinli Storage adreslerinden
                // gösterilir; diğer kaynaklar hiç render edilmez.
                img: ({ node, src, alt }) => {
                  void node;
                  const safeSrc =
                    typeof src === "string" ? allowedImageSrc(src) : null;
                  if (!safeSrc) return null;
                  return (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={safeSrc}
                      alt={alt ?? ""}
                      loading="lazy"
                      decoding="async"
                    />
                  );
                },
              }}
            >
              {markdown}
            </ReactMarkdown>
          </div>

          {citations.length > 0 && (
            <section
              className={styles.citationsSection}
              aria-labelledby="sources"
            >
              <h2
                id="sources"
                className={styles.citationsTitle}
                data-reveal
              >
                Kaynakça
              </h2>
              <ol className={styles.citationsList}>
                {citations.map((citation, index) => (
                  <li
                    key={`${citation}-${index}`}
                    className={styles.citationItem}
                    data-reveal
                    style={{ "--i": index % 4 } as CSSProperties}
                  >
                    {citationParts(cleanCitation(citation)).map((part, partIndex) =>
                      EXTERNAL_LINK.test(part) ? (
                        <ExternalLink key={`${part}-${partIndex}`} href={part}>
                          {part}
                        </ExternalLink>
                      ) : (
                        <span key={`${part}-${partIndex}`}>{part}</span>
                      ),
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {service && (
            <aside className={styles.sisterBox} aria-labelledby="related-service">
              <h2 id="related-service" className={styles.citationsTitle}>
                İlgili hizmet
              </h2>
              <p>
                Bu konudaki muayene, tanı ve tedavi süreci hakkında bilgi için:{" "}
                <Link href={service.href}>{service.title}</Link>
              </p>
            </aside>
          )}
          {related.length > 0 && (
            <nav className={styles.related} aria-labelledby="related-articles">
              <h2 id="related-articles" className={styles.citationsTitle}>
                {relatedTitle}
              </h2>
              <ul className={styles.relatedList}>
                {related.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href}>{item.title}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {moreServices.length > 0 && (
            <nav className={styles.related} aria-labelledby="more-services">
              <h2 id="more-services" className={styles.citationsTitle}>
                Diğer hizmetler
              </h2>
              <ul className={styles.relatedList}>
                {moreServices.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href}>{item.title}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {sister && (
            <aside className={styles.sisterBox} aria-labelledby="sister-site">
              <h2 id="sister-site" className={styles.citationsTitle}>
                Bu konuda daha fazlası
              </h2>
              <p>
                {sister.topic} hakkında ayrıntılı bilgi, makaleler ve sık sorulan
                sorular için:{" "}
                <a href={sister.href}>{sister.name}</a>
              </p>
            </aside>
          )}

          <section className={styles.contactBlock} aria-labelledby="contact-block">
            <h2 id="contact-block" className={styles.citationsTitle}>
              Randevu ve bilgi için
            </h2>
            <p>Randevu ile hasta kabul edilir.</p>
            <ContactActions topic={isService ? title : undefined} />
          </section>

          <footer className={styles.footer}>
            <Link href={backHref} className={styles.backButton}>
              ← {backLabel}
            </Link>
          </footer>
        </div>
      </article>
    </main>
  );
}
