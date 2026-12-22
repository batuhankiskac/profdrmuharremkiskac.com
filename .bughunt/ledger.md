# Bug Hunt Ledger

The repository is public: security findings are listed here without details.
BH-1 .. BH-5 are used by the earlier light round (see `tests/seo-fixes.test.ts`).

## Risk map
| rank | unit | why | categories |
|---|---|---|---|
| 1 | `src/app/admin/**`, `lib/auth.ts`, `api/session` | authorization boundary | SEC |
| 2 | `article-approval`, `publish-schedule`, date output | time zones, daily user path | BND, CONTRACT |
| 3 | `content.ts`, `content-admin*.ts`, `slug.ts` | caching, transactions, public URLs | STATE, CONC, ERR |
| 4 | `markdown-media`, `ContentDetail`, `uploads`, CSP | external input, media | BND, SEC, RES |
| 5 | `AnalyticsConsent`, `contact-*`, `api/olcum`, 404 page | consent, public write endpoint | STATE, CONTRACT, SEC |
| 6 | `service-match`, `sister-*`, `scripts/seed` | new mezotherapy pages, keyword rules | CONTRACT, BND |
| 7 | `sitemap`, `metadata`, `schema`, redirects | SEO output | CONTRACT |

## Targets per round
| round | targets |
|---|---|
| 1 | admin pages and server actions x SEC; session route x SEC |
| 2 | `article-approval`, `publish-schedule` x BND/CONC; article dates in page, JSON-LD, Open Graph, sitemap x CONTRACT |
| 3 | `content-admin*.ts`, `content.ts` x STATE/ERR; `slug.ts` x STATE; `validation.ts` x BND; environment parsing x CONTRACT |
| 4 | `markdown-media`, `ContentDetail`, `ArticlePreview`, CSP x CONTRACT; `uploads` x BND; `text.ts` x PERF; JSON-LD x SEC |
| 5 | `AnalyticsConsent`, `contact-*` x STATE/CONTRACT; `api/olcum`, `api/session` x SEC; root 404 page x CONTRACT; redirects (local production build) |
| 6 | `service-match`, `sister-sites`, `related` x CONTRACT/BND; `scripts/seed` x CONTRACT; mezotherapy and check-up seed data |
| 7 | fix diffs of rounds 1-6; admin UI, ISR and cache end to end on a production build with a fake Firestore |
| 8 | round 7 diff; 21 malformed or incomplete documents crawled through public and admin pages; Firestore outage; malformed URLs (production build, fake Firestore) |
| 9 | independent review of the full diff and of the riskiest older units; public output compared with the original commit; `api/session` x SEC |
| 10 | fresh review of the full diff for side effects (about 85 topic titles and 200,000 random slug collections executed against the old and new code) |
| 11 | admin forms in a browser (production build, fake Firestore) x ERR/CONC: failed, slow and lost requests, ended session, two tabs, repeated submits |
| 12 | random-input runs of citation, Markdown-to-text, slug, YouTube, schedule and own-site link parsers x BND (differential against the real Markdown renderer) |
| 13 | 54 public pages in a browser (production build, fake Firestore with 25 services and 24 articles) x CONTRACT/STATE: links, headings, canonical, JSON-LD, service to article lists, no JavaScript, axe, 320 px and 400% zoom; publish moment; Firestore outage during and after a build |
| 14 | keyboard walk, client navigation, back button, consent banner, map and video focus on desktop and mobile; axe on eight admin pages x STATE/CONTRACT |
| 15 | independent review of the visit counter, related links, login, static pages, scripts; image uploads in a browser |
| 16 | login, logout and session flows in a browser (auth server simulated in the browser); public output of 56 addresses compared with the original commit |
| 17 | editing the same record in two tabs; stale admin forms after client navigation |
| 18 | independent review of the changes made in rounds 10-15 (side effects) |
| 19 | mutation testing of 14 `src/lib` modules and the proxy (run outside the repo) |
| 20 | rendering of difficult Markdown (tables, footnotes, HTML, long words) on public pages and in the admin preview, 320-1280 px |
| 21 | independent review of the changes made in rounds 15-20 |
| 22 | independent hunt: motion, menu, consent, print, high contrast, redirects, odd stored data, contract with makale-studio |
| 23 | the admin panel on a phone over weeks of use; text pasted from Word, WhatsApp and chats |
| 24 | seed and migration scripts, crawler view, outages, API routes (executed against fakes) |
| 25 | independent review of the changes made in rounds 21-23 |
| 26 | visitor view: large system font, page zoom, phone in landscape, keyboard, translation, old tabs |
| 27 | independent review of the changes made in rounds 24-26; visit sources on the statistics page; 26,000 random lists compared with the rendered page |
| 28 | services, videos and old articles managed on a desktop (production build, fake Firestore) |
| 29 | passing time (New Year, scheduled articles, long-running server); page weight, images, layout shift, 200 articles and 60 services |
| 30 | review of rounds 27-29; interactions between features: schedule and slugs, revisions, shared images, two admins, old deployment, consent and counter |
| 31 | review before the merge: admin saves after a lost answer, a retry, a second tab, reload and Back; 60 public addresses compared with the original commit; tests in three time zones and with a shifted date |

## Findings
| id | file | cat | defect (one line) | severity | status | test / fix ref |
|---|---|---|---|---|---|---|
| BH-10 | `src/app/admin/**/page.tsx` | SEC | admin pages did not verify the session themselves | high | fixed | `tests/admin-guard.test.ts` |
| BH-11 | `lib/schema.ts`, `app/sitemap.ts`, article page | CONTRACT | approval sets `updatedAt` before `publishAt`, so scheduled articles showed "Son güncelleme", `dateModified` and `lastmod` earlier than their publish date | medium | fixed | `tests/article-dates.test.tsx` |
| BH-12 | `ContentDetail.tsx`, `lib/schema.ts` | BND | calendar days compared in UTC instead of Europe/Istanbul | low | fixed | `tests/article-dates.test.tsx` |
| BH-20 | admin service and video pages | STATE | the edit form was filled from the public data cache; saving could write outdated text back over newer text | medium | fixed | `tests/content-admin-storage.test.tsx` |
| BH-21 | `content-admin.ts` deleteContent | STATE | deleting one of several same-titled documents renumbered the others, so a live `-2` URL became a 404 | medium | fixed | `tests/content-admin-storage.test.tsx` |
| BH-22 | `uploads.ts` deleteImage | ERR | without a configured bucket every delete reported failure although the document was gone | low | fixed | `tests/content-admin-storage.test.tsx` |
| BH-23 | `validation.ts` requiredText | BND | CRLF line breaks from the browser counted twice against the length limit | low | fixed | `tests/content-admin-storage.test.tsx` |
| BH-24 | `firebase-admin.ts`, `next.config.ts`, migration script | CONTRACT | blank server variables (as in `env-example.txt`) did not fall back to the public ones | low | fixed | `tests/firebase-env.test.ts` |
| BH-30 | `next.config.ts` | CONTRACT | the CSP blocked `storage.googleapis.com` images that the Markdown renderer allows | medium | fixed | `tests/media-hunt.test.tsx` |
| BH-31 | `markdown-media.ts` sitePath | BND | a doubled slash in an own-site link produced a protocol-relative address | low | fixed | `tests/media-hunt.test.tsx` |
| BH-32 | `ArticlePreview.tsx` | CONTRACT | phone and WhatsApp links had no address in the approval preview | low | fixed | `tests/media-hunt.test.tsx` |
| BH-33 | `markdown-media.ts` citationParts | BND | `>`, curly quotes and `**` after a URL became part of the link | low | fixed | `tests/media-hunt.test.tsx` |
| BH-34 | `schema.ts` | CONTRACT | JSON-LD citations contained raw list numbers and Markdown marks | low | fixed | `tests/media-hunt.test.tsx` |
| BH-40 | `app/not-found.tsx` | CONTRACT | on unmatched URLs the "Çerez tercihleri" button did nothing and phone/WhatsApp clicks were not counted | medium | fixed | `tests/not-found.test.tsx`, e2e |
| BH-41 | `AnalyticsConsent.tsx` | STATE | consent given in another tab loaded GTM before the consent update was written | low | fixed | e2e |
| BH-42 | `api/olcum/route.ts` | RES | an oversized body was read before being refused | low | fixed | `tests/olcum-route.test.ts` |
| BH-50 | `service-match.ts` | CONTRACT | no rules for the check-up and five mezotherapy services: their articles linked to internal medicine or hair loss, and the new pages listed no articles | medium | fixed | `tests/topic-match.test.ts` |
| BH-51 | `service-match.ts` | BND | "romat" and "anemi" matched inside unrelated words (aromaterapi, hanemizde) | low | fixed | `tests/topic-match.test.ts` |
| BH-52 | `sister-sites.ts` | BND | titles written "SIBO" (dotless capital I) never suggested SIBO Klinik | medium | fixed | `tests/topic-match.test.ts` |
| BH-53 | `scripts/seed/seed-services.mjs` | CONTRACT | duplicate title or slug inside one seed file was not skipped | low | fixed | `tests/seed-script.test.ts` |
| BH-60 | `ApprovalActions.tsx`, `UnscheduleForm.tsx` | STATE | the success message (with the publish date) vanished with its card, so approve, reject and undo gave no confirmation | medium | fixed | `tests/action-notice.test.tsx` |
| BH-70 | dynamic routes | BND | an address with broken percent-encoding (e.g. `/makaleler/%FF`) answers 500 instead of 400/404 | low | open: answered by Next.js before app code runs | none |
| BH-80 | `markdown-media.ts` | BND | regression of BH-33: old DOIs containing `<...>` were cut | low | fixed | `tests/media-hunt.test.tsx` |
| BH-81 | `content-admin.ts` slugsToFreeze | STATE | gap in BH-21: storing one slug could renumber another document | low | fixed | `tests/content-admin-storage.test.tsx` |
| BH-82 | `MotionObserver.tsx` | STATE | sections not yet scrolled to were blank when printed | low | fixed | e2e |
| BH-83 | `service-match.ts` | BND | five common topics (e.g. huzursuz bağırsak, ülseratif kolit) matched the wrong service | low | fixed | `tests/topic-match.test.ts` |
| BH-90 | `service-match.ts` | BND | side effect of BH-50/83: "bölgesel yağlanma", bare "lipoliz" and "serum" blood values sent disease articles to a treatment page; hair and skin titles with words before "mezoterapi" went to the parent page | medium | fixed | `tests/topic-match.test.ts` |
| BH-100 | `AdminActionForm.tsx`, `admin/actions.ts`, `proxy.ts` | ERR | saving while offline or after the session ended replaced the form, so the typed article was lost | medium | fixed | `tests/admin-failed-save.test.ts`, browser run |
| BH-101 | `ApprovalActions.tsx` | STATE | a failed rejection erased the typed note | low | fixed | browser run (the note is kept only by the DOM; no DOM test environment here) |
| BH-110 | `markdown-media.ts` cleanCitation | BND | a citation written as `[text](url)` showed raw brackets; `[url](url)` linked to a broken address | low | fixed | `tests/media-hunt.test.tsx` |
| BH-111 | `article-approval.ts` rejectArticle | BND | CRLF line breaks counted twice, so a long rejection note was cut silently (same class as BH-23) | low | fixed | `tests/article-approval.test.ts` |
| BH-120 | `/makaleler`, `/hizmetler`, `/videolar` | CONTRACT | the lists were invisible without JavaScript: the prerendered HTML kept them in a hidden element | medium | fixed | `tests/list-pages-no-js.test.tsx` |
| BH-121 | `content.ts` | STATE | lists prerendered empty by a build without Firestore access stayed public for 5 minutes after a deployment | medium | fixed: replaced after the first visit | `tests/build-fallback.test.ts` |
| BH-130 | `MobileCtaBar.module.css` | CONTRACT | on mobile a link reached with the keyboard could stay under the fixed call bar | low | fixed | e2e |
| BH-140 | `contact-beacon.ts` | STATE | a link of the site opened in a new tab was counted as a second, direct visit | medium | fixed | `tests/public-hunt.test.tsx` |
| BH-141 | `contact-beacon.ts` | STATE | a page prerendered by the browser but never shown was counted as a visit | low | fixed | `tests/public-hunt.test.tsx` |
| BH-142 | `service-match.ts`, `sister-sites.ts` | BND | "kupa" matched inside "okupasyonel" (same class as BH-51) | low | fixed | `tests/public-hunt.test.tsx` |
| BH-143 | `related.ts` | BND | three-letter topics (gut, B12, IBS) were ignored, so related articles were simply the newest ones | low | fixed | `tests/public-hunt.test.tsx` |
| BH-144 | `LoginForm.tsx` | ERR | a lost connection during login was reported as wrong login details | low | fixed | `tests/public-hunt.test.tsx` |
| BH-145 | `uploads.ts` | ERR | the message for too many pixels was never reached; the picture was called unreadable | low | fixed | `tests/public-hunt.test.tsx` |
| BH-170 | `content-admin.ts`, edit pages | CONC | saving a form opened earlier silently replaced newer text saved in another tab or by another admin | medium | fixed | `tests/content-admin-storage.test.tsx` |
| BH-180 | `related.ts` | BND | three-letter filler words (kaç, iyi, yan) and suffixes after an apostrophe outranked the topic (side effect of BH-143) | medium | fixed | `tests/public-hunt.test.tsx` |
| BH-181 | `service-match.ts` | BND | some drip, lipolysis and regional fat articles lost their treatment page; two keywords could be read as one phrase (side effects of BH-90) | medium | fixed | `tests/topic-match.test.ts` |
| BH-182 | `contact-stats.ts` | STATE | a phone or WhatsApp click in a new tab opened from the ad landing page was counted as direct (rest of BH-140) | low | fixed | `tests/public-hunt.test.tsx` |
| BH-183 | `markdown-media.ts` | BND | citations with brackets in the link text, a link title or `<address>` still showed Markdown signs (rest of BH-110) | low | fixed | `tests/media-hunt.test.tsx` |
| BH-184 | `settle.ts` | ERR | after a new deployment the message only advised trying again, which cannot work | low | fixed | `tests/admin-failed-save.test.ts` |
| BH-200 | Markdown rendering | BND | two ranges written with a single ~ ("1~2 kez, 3~4 hafta") struck through the text between them | medium | fixed | `tests/markdown-render.test.tsx` |
| BH-201 | Markdown rendering | BND | `<br>` (e.g. in table cells) and HTML comments were shown as text | low | fixed | `tests/markdown-render.test.tsx` |
| BH-202 | Markdown rendering | BND | footnotes had English labels; on the approval page footnotes of different articles shared ids, so a link could jump to another article | low | fixed | `tests/markdown-render.test.tsx` |
| BH-203 | `ContentDetail.module.css`, `ArticlePreview.module.css` | BND | words in table cells were broken into letters on phones instead of letting the table scroll | medium | fixed | browser run |
| BH-204 | `onay.module.css`, `HomeServices.module.css` | BND | a wide table or code block made the approval page scroll sideways; a very long word in a service title did so on the home page at 320 px | low | fixed | browser run |
| BH-210 | `contact-beacon.ts` | STATE | a visit was not counted when the first page was left before its script ran (side effect of BH-140) | medium | fixed | `tests/public-hunt.test.tsx` |
| BH-211 | `markdown-plugins.ts` | BND | `<br>` or a comment at the start of a block still showed the whole block as raw text (rest of BH-201) | low | fixed | `tests/markdown-render.test.tsx` |
| BH-212 | `text.ts` | BND | comments and footnote marks appeared in excerpts and meta descriptions | low | fixed | `tests/markdown-render.test.tsx` |
| BH-213 | `service-match.ts` | BND | inflected forms of "saç", more blood values and eye pressure led to the wrong service | low | fixed | `tests/topic-match.test.ts` |
| BH-214 | `content-admin.ts` | CONC | after a save whose answer was lost, the message about newer text named only other tabs | low | message corrected | - |
| BH-220 | `MobileCtaBar`, `AnalyticsConsent`, site layout | STATE | call bar, cookie card and skip link covered text on every printed page | medium | fixed | e2e |
| BH-221 | `Header.module.css` | BND | the mobile menu button was invisible in high contrast mode | low | fixed | e2e |
| BH-222 | `AnalyticsConsent.tsx` | STATE | the cookie dialog stayed open over the privacy page it links to | low | fixed | e2e |
| BH-223 | article page metadata | STATE | after editing the title or summary of a generated article, the search title and description keep the old generated text; the form does not show them | medium | open: changes page titles, question to the owner | - |
| BH-230 | `ActionNotice.tsx`, `ApprovalActions.tsx`, `UnscheduleForm.tsx` | STATE | after approving a draft further down, the next draft's button moved under the finger and the message was off screen, so a second tap approved another article | high | fixed | browser run |
| BH-231 | Markdown rendering, `text.ts` | BND | interrupted lists were numbered 01, 01, 01; "2. trimesterde ..." was shown as "01 trimesterde ..." and lost its number in descriptions | high | fixed | `tests/pasted-text.test.tsx` |
| BH-232 | `validation.ts` | BND | invisible characters from pasted text broke addresses, links and headings | medium | fixed | `tests/pasted-text.test.tsx` |
| BH-233 | admin forms, `article-approval.ts` | ERR | text over the limit was cut silently by the browser (title, summary, reject note) instead of being reported | medium | fixed | `tests/pasted-text.test.tsx`, `tests/article-approval.test.ts` |
| BH-234 | `content-collections.ts`, `markdown-plugins.ts` | BND | pasted bullets ran together in one line; a paragraph with a first-line indent became a code block | low | fixed | `tests/pasted-text.test.tsx` |
| BH-235 | `olcum.module.css` | BND | the statistics tables were unreadable on a phone | medium | fixed | browser run |
| BH-240 | `seed-services.mjs` | ERR | a mistyped `--dry-run` wrote for real; a dry run without a token did not say that existing services are unchecked; titles differing only in punctuation were added twice | low | fixed | `tests/seed-script.test.ts` |
| BH-241 | `migrate-image-fields.mjs` | STATE | the migration marked every migrated page as edited today | low | fixed | run against a fake |
| BH-242 | `sitemap.ts` | PERF | during an outage the sitemap waited for two timeouts in a row | low | fixed | - |
| BH-250 | `markdown-plugins.ts`, `text.ts` | BND | "7. günde ... 10. günde ... 14. günde" was shown as 7, 8, 9; sentences with an ordinal were still numbered as steps of an unrelated list (rest of BH-231) | high | fixed | `tests/pasted-text.test.tsx` |
| BH-251 | `validation.ts` | BND | direction marks and leading no-break spaces in pasted text broke links and lists (rest of BH-232) | low | fixed | `tests/pasted-text.test.tsx` |
| BH-252 | `markdown-plugins.ts` | BND | footnotes and reference links were lost in a block that starts with `<br>` (side effect of BH-211) | low | fixed | `tests/pasted-text.test.tsx` |
| BH-253 | `ActionNotice.tsx`, `ApprovalActions.tsx` | STATE | a finished approval interrupted typing in another reject note; on a very slow connection the pause ended before the card was gone (side effects of BH-230) | medium | fixed | browser run |
| BH-260 | `Header.module.css`, `button.module.css` | BND | with a large system font or page zoom the menu button was pushed off the screen and pages scrolled sideways | medium | fixed | `tests/e2e/site.spec.ts` |
| BH-261 | `AnalyticsConsent.module.css` | BND | on a phone in landscape the cookie buttons were cut off or out of view | medium | fixed | `tests/e2e/site.spec.ts` |
| BH-262 | `AnalyticsConsent.module.css` | STATE | keyboard focus went behind the cookie banner (rest of BH-130) | low | fixed | `tests/e2e/site.spec.ts` |
| BH-263 | `MapEmbed.module.css`, `iletisim/page.module.css` | BND | the button that shows the map was cut off with a large font | low | fixed | `tests/e2e/site.spec.ts` |
| BH-264 | `gizlilik/page.tsx` | CONTRACT | the public privacy page shows the note that it is an unreviewed template, and does not name everything the anonymous count stores | medium | question to owner | legal text, not changed |
| BH-270 | `contact-stats.ts` | BND | links in Gmail, Yahoo Mail and the YouTube app counted as organic search; Android apps of Instagram and Facebook as "Diğer" | low | fixed | `tests/contact-stats.test.ts` |
| BH-271 | `text.ts`, `markdown-plugins.ts` | BND | side effects of BH-250: numbers of nested lists in descriptions; steps such as "2. eGFR" or after a subheading lost their list style | low | fixed | `tests/pasted-text.test.tsx` |
| BH-280 | `service-match.ts` | STATE | a new service with a similar name took over all article links of the established service page | medium | fixed | `tests/service-match.test.ts` |
| BH-281 | `VideoFields.tsx` | CONTRACT | YouTube addresses without https:// were stopped by the browser although the server accepts them | low | fixed | browser run |
| BH-282 | `content-admin.ts` | STATE | saving without a change set the public "Son güncelleme", `dateModified` and `lastmod` to today | low | fixed | `tests/content-admin.test.ts` |
| BH-283 | `AdminActionForm.tsx` | ERR | an empty image file was ignored without a message | low | fixed | browser run |
| BH-290 | `contact-stats-server.ts` | RES | the daily statistics document grew with addresses that are not pages of the site | medium | fixed: only real pages and a limited number of unnamed campaigns are kept apart | `tests/contact-stats-server.test.ts` |
| BH-291 | `app/not-found.tsx` | STATE | the footer year of the 404 page stayed at the year of the build | low | fixed | server run with a shifted clock |
| BH-300 | `content-admin.ts` | STATE | BH-282 did not cover texts written by a script (final line break, spaces): saving without a change still moved the update date | low | fixed | `tests/content-admin.test.ts` |
| BH-301 | `content-admin.ts` | STATE | deleting a rejected article or replacing its cover also deleted the image file when its published revision uses the same one | medium | fixed: a file another document uses stays | `tests/content-admin.test.ts` |
| BH-302 | `article-approval.ts`, `ApprovalActions.tsx` | CONC | "Onayla" published a text that had changed since the approval page was opened (same class as BH-170) | medium | fixed | `tests/article-approval.test.ts`, browser run |
| BH-310 | `content-admin.ts` | ERR | when a save was stored but its answer was an error, the new cover image was deleted although the record used it | medium | fixed | `tests/content-admin.test.ts` |
| BH-311 | `settle.ts`, `content-admin.ts` | CONC | after a lost answer the message asked to try again, which added a new record twice | low | message corrected: check the list first | `tests/admin-failed-save.test.ts` |

## Rejected
| candidate | reason |
|---|---|
| server actions without an authorization check | all 11 actions verify the session first |
| www / legacy redirects lose the query string or miss encoded Turkish letters | checked on a local production build: correct |
| two approvals landing on the same day | lock document serializes the transactions; covered by existing tests |
| slot around midnight or an offset change | no defect found in review; covered by `tests/publish-schedule.test.ts` |
| image removed when Firestore commits but the client sees an error | needs an ambiguous commit; not reproducible with fakes |
| cached full article leaks after unscheduling | visibility is checked again at read time; covered by tests |
| uploads: rotated, transparent, AVIF and truncated files | checked with real sharp: correct output or a clear message |
| `<` in content closing the JSON-LD script | escaped; covered by `tests/schema.test.ts` |
| slow `stripMarkdown` on pathological input | only trusted admin text, capped at 20,000 characters |
| consent banner with blocked localStorage | choice is kept in memory, no error (checked in Chromium) |
| traffic source classification | no wrong result for the referrers and ad parameters tried in `tests/contact-stats.test.ts` |
| seed data: slugs, ids, lengths, `[n]` references | all 14 documents consistent |
| seed script overwriting an existing document | create-only precondition works against a fake API |
| approve, undo, reject, edit, delete not reaching the public pages | all visible at once on a production build |
| scheduled article not appearing after `publishAt` | appears in the page, list and sitemap |
| regressions in the fixes of rounds 1-6 | none found |
| missing, null or wrongly typed fields crash a page | every page rendered; sitemap lists only pages that answer 200 |
| script in a title, body or citation executes | escaped on public and admin pages |
| Firestore outage | detail pages show the retry screen, admin retry recovers, nothing empty is cached by the CDN for detail pages or the sitemap |
| session route accepts non-admin, stale or invalid logins | refused; `tests/session-route.test.ts` |
| titles, descriptions, URLs or service text changed by the fixes | identical on 28 addresses; only dates, plus the SIBO Klinik box on SIBO titles |
| slug freeze, citation links, date, consent, print, 404 and cache fixes have side effects | none found in the fresh review |
| double click, repeated Enter or a slow backend creates duplicates | one document each time |
| approving the same article in two tabs | second tab shows a clear message |
| slug, slug assignment, schedule slot, excerpt length | no wrong result in 5,000 to 50,000 random inputs each |
| Markdown-to-text differs from the renderer | identical on all 14 seed descriptions; only escapes, entities and tables differ, outside realistic opening text |
| links, anchors, canonicals, headings, duplicate ids, JSON-LD on 54 pages | no error; each mezotherapy page lists its own article |
| horizontal overflow or sections that stay hidden at 320x256 px | none |
| a scheduled address opened before `publishAt` keeps a cached 404 | at most 5 minutes plus one visit, and the address is not linked anywhere before that; ISR limit |
| axe: contrast 4.37 instead of 4.5 on one small label, card link names | design choice, left unchanged |
| content hidden after client navigation, back or quick successive clicks | none; scroll position is restored |
| axe on admin pages | one minor note on the statistics page |
| contact clicks before consent are replayed after a later consent | tag commands are processed in order, so they are read while consent is still denied; reported to the owner because of the privacy text |
| image with Turkish letters in its name is dropped | limitation of the test browser's locale, not of the site |
| replaced, failed or invalid uploads | old image removed, new one cleaned up, clear messages |
| migration script does not load `.env.local` | one-time script, stops before touching data |
| login: non-admin, wrong password, too many attempts, disabled user, lost connection, broken session answer, stale cookie; back button after logout | clear message or correct redirect, no admin content shown |
| titles, descriptions, canonicals, URLs, headings or content text changed by rounds 1-15 | unchanged; only dates, the topic boxes and "Bu konudaki makaleler" lists differ |
| admin list or edit form shows old text after a save, client navigation or back/forward | always current |
| new tabs opened from deeper pages after an ad visit count as direct clicks | would need a source shared between tabs, i.e. stored for longer than the visit; left as it is |
| server actions, redirects, build fallback, image metadata, list pages after rounds 10-15 | no defect found |
| survivors in `uploads.ts` and `content.ts` (15% and 58% killed) | no defect behind them; upload, image removal and service addresses now covered by `tests/mutation-gaps.test.ts` (65% and 73%) |
| other survivors | equivalent or cosmetic changes |
| other HTML tags are shown as text | intended: HTML from content is never rendered |
| accepting a changed second save after a lost answer | needs an extra field in the shared Firestore documents; nothing is lost, the admin copies and reloads |
| redirects with encoded addresses and query strings, odd titles and summaries, 308 records in the admin list, consent with the back/forward cache | correct |
| cover images on `storage.googleapis.com` do not load | only if makale-studio writes such addresses; no sign of it |
| table rows pasted from Word without Markdown signs run together | needs a table editor; not a defect of the site |
| an uncached page waits for two timeouts (16 s) while Firestore hangs | Next.js runs the failed read again for the error page; rare |
| 404 page of a removed article has no visible text without JavaScript | how Next.js answers `notFound()` on cached routes; status and noindex are correct |
| sideways scroll at 320 px with a 200 % font | 10 to 80 px left; menu and buttons stay reachable |
| `experimental.isrFlushToDisk: false` | after a restart a page changed or removed since the build could be served once in its build version, and the image cache would be off |
| no success message after saving, delete question without the title, no way to remove a cover, no edit page for videos | new features, not defects |
| cover images of the first list cards load lazily | largest paint improved by 0 to 200 ms only |
| the version check lets typed text be lost or newer text be overwritten (lost answer, retry, second tab, reload, Back) | executed in Chromium: the save is refused with the typed text kept, or the form shows the current text with its own version; there is no fixed record id |

## Eliminated bug classes
| pattern | instances fixed | guard |
|---|---|---|
| admin entry point relying on another component for authorization | 12 pages | `tests/admin-guard.test.ts` enumerates pages and actions |
| raw `updatedAt` used as public modification date | 4 | `effectiveModifiedAt` |
| ISO `slice(0, 10)` as a calendar day | 2 | `istanbulDayKey` |
| admin page reading through the public cache | 3 | `content-admin-read.ts` |
| `process.env.X ??` fallback with blank values | 5 | `tests/firebase-env.test.ts` |
| public page and admin preview using different Markdown rules | 2 | `lib/markdown-url.ts` shared |
| page outside the (site) layout missing its shared parts | 1 | `tests/not-found.test.tsx` |
| Turkish lower-casing before comparing with ASCII terms | 1 | `tests/topic-match.test.ts`; other uses fold the dotless i |
| message rendered inside an item that the action removes | 2 | `ActionNotice.tsx` |
| server action failure thrown into the error screen | 4 forms | `components/admin/settle.ts` |

## Yield
| round | units | findings | confirmed | rejected | critical |
|---|---|---|---|---|---|
| 1 | admin pages, actions, session route | 3 | 1 | 2 | 1 |
| 2 | approval, scheduling, article dates | 4 | 2 | 2 | 0 |
| 3 | admin reads and writes, slugs, validation, env | 7 | 5 | 2 | 0 |
| 4 | Markdown, citations, uploads, JSON-LD, CSP | 8 | 5 | 3 | 0 |
| 5 | consent, contact counter, 404, redirects | 5 | 3 | 2 | 0 |
| 6 | topic matching, sister links, seeds | 6 | 4 | 2 | 0 |
| 7 | fix review, admin UI end to end | 4 | 1 | 3 | 0 |
| 8 | malformed data, outage, round 7 diff | 4 | 1 (low, open) | 3 | 0 |
| 9 | independent review, SEO comparison, session route | 6 | 4 (low) | 2 | 0 |
| 10 | full diff | 1 | 1 | 1 | 0 |
| 11 | admin forms under failure | 4 | 2 | 2 | 0 |
| 12 | parsers | 4 | 2 | 2 | 0 |
| 13 | public pages, services, build and publish timing | 6 | 2 | 4 | 0 |
| 14 | keyboard, mobile, navigation, admin accessibility | 3 | 1 | 2 | 0 |
| 15 | counter, related links, login, uploads | 11 | 6 | 4 | 0 |
| 16 | login flow, SEO comparison | 0 | 0 | 0 | 0 |
| 17 | concurrent and stale edits | 1 | 1 | 0 | 0 |
| 18 | side effects of rounds 10-15 | 7 | 5 | 1 | 0 |
| 19 | mutation testing | 0 | 0 | 0 | 0 |
| 20 | Markdown rendering | 6 | 5 | 1 | 0 |
| 21 | side effects of rounds 15-20 | 5 | 5 | 0 | 0 |
| 22 | print, accessibility modes, contract | 4 | 4 | 0 | 0 |
| 23 | admin on a phone, pasted text | 7 | 6 | 1 | 0 |
| 24 | scripts, crawler, outages | 6 | 3 | 2 | 0 |
| 25 | side effects of rounds 21-23 | 6 | 6 | 0 | 0 |
| 26 | visitor view | 6 | 5 | 0 | 0 |
| 27 | side effects of rounds 24-26; visit sources | 4 | 4 | 0 | 0 |
| 28 | content editor on a desktop | 4 | 4 | 0 | 0 |
| 29 | passing time, performance | 2 | 2 | 0 | 0 |
| 30 | rounds 27-29, interactions | 3 | 3 | 0 | 0 |
| 31 | review before the merge | 2 | 2 | 0 | 0 |
