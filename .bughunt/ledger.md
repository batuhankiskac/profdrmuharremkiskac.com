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

## Findings
| id | file | cat | defect (one line) | severity | status | test / fix ref |
|---|---|---|---|---|---|---|
| BH-10 | `src/app/admin/**/page.tsx` | SEC | admin pages did not verify the session themselves | high | fixed | `tests/admin-guard.test.ts` |

## Rejected
| candidate | reason |
|---|---|
| server actions without an authorization check | all 11 actions verify the session first |
| www / legacy redirects lose the query string or miss encoded Turkish letters | checked on a local production build: correct |

## Eliminated bug classes
| pattern | instances fixed | guard |
|---|---|---|
| admin entry point relying on another component for authorization | 12 pages | `tests/admin-guard.test.ts` enumerates pages and actions |

## Yield
| round | units | findings | confirmed | rejected | critical |
|---|---|---|---|---|---|
| 1 | admin pages, actions, session route | 3 | 1 | 2 | 1 |
