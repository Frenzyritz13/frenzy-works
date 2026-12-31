# Frenzy Works website architecture

**Recommendation.** Keep the material workbench as a small browser-only component. Build the production site in the existing GitHub repo with Next.js on Vercel and Supabase for Postgres, sign-in, and media storage. Launch the marketplace as a moderated directory with enquiries or links to sellers. Add checkout only if Frenzy Works decides to process orders for artists. The workbench preview is the design deliverable for this round. The services below describe the production build.

## Stack choices

| Architecture | When it fits | Trade-off |
| --- | --- | --- |
| Static site on Vercel with event links and hand-edited content | Brand and interaction preview, or an early public brochure | Fast to ship. A separate booking service or backend would still be needed for leader permissions and double-booking protection. |
| **Next.js on Vercel with Supabase** | Public calendar, leader-only reservations, moderation, and a community directory | One application and one operational database. Build a small admin area for day-to-day edits. [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers) · [Supabase Next.js auth](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs) |
| Next.js and Supabase with a dedicated CMS or commerce service | A larger editorial team needs previews and release workflows, or sellers need managed orders and payouts | Add the specialist service when that workflow needs it. Keep reservations, permissions, and source IDs in Postgres. [Sanity Studio](https://www.sanity.io/docs/studio) · [Razorpay Route](https://razorpay.com/docs/payments/route) |

```mermaid
flowchart LR
    V[Visitors] --> W[Next.js on Vercel]
    A[Members, leaders and admins] --> W
    W --> Auth[Supabase Auth]
    W --> DB[(Postgres)]
    W --> Media[Supabase Storage]
    Ext[Event platforms] --> Sync[Scheduled imports]
    Sync --> DB
    V --> Register[Registration on the source platform]
```

Keep the header, pages, and content usable while the workbench loads. The draggable pieces and their connections can run locally in the browser. Cache public directories and event listings, and refresh them when records change. Fetch reservations, member data, and gated codes from authenticated routes. Store approved public images and pending uploads separately. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

## Pages and roles

| Page | Visitor experience | Editing and permissions |
| --- | --- | --- |
| `/events` | One upcoming list and calendar in Bengaluru time, with a source label and the original registration link | Admins import, deduplicate, correct, and add events held offline. |
| `/book` | Sign in to see availability and reserve a studio resource | Only leaders explicitly approved for an active community can reserve within their permissions. Leaders can manage their own reservations. Admins grant or revoke access, and add maintenance or private blocks. |
| `/community` and `/community/accolades` | Sister community profiles for groups such as Absurd Industries and Lagrange Point, with a separate feed of people and the contributions being recognised | Publish approved names, images, and contributions with consent. Signed-in members and leaders can nominate someone. Admins review before publishing. |
| `/spotlight` and `/spotlight/[slug]` | Artist and expert profiles with a bio, disciplines, portfolio links, and past or upcoming Frenzy Works workshops | Admins approve profiles and link them to events and projects. An expert can appear here without needing a site account. |
| `/partners` | Brand profiles, what they supply, how to redeem, and offer terms | Admins choose whether an offer is public or member-only. Gated codes are returned only after eligibility checks and have their own expiry and redemption rules. |
| `/marketplace` and `/marketplace/[slug]` | Approved listings for work by artists and community members, with an enquiry or seller checkout link | Approved sellers manage their own drafts, price, pickup or delivery details, and availability. Admins publish and handle reports. |

Use additive roles. A member can also be a leader or seller. Store leader approvals on a `community_memberships` row, with community, status, expiry if applicable, and approving admin. A general member account carries no booking permission. Verify the signed-in user and active permission on each write, and enforce access with Postgres row-level security. Keep role assignment and offer secrets server-side. [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Reservations and the event calendar

**One authority for availability.** Put reservations, admin blocks, and any temporary booking holds in a shared `space_reservations` table. Use `tstzrange` with half-open windows and a Postgres exclusion constraint on the resource and overlapping occupied time. Confirm or reschedule in one transaction and show a clear conflict with alternative availability. If one room can book its tables individually or as a whole, reserve every affected resource within that transaction. Expire holds explicitly if a review workflow needs them. Display times in `Asia/Kolkata`, and show busy or free publicly only if Frenzy Works wants that visibility. Keep member names and notes private. [PostgreSQL range constraints](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT)

**One event listing per occurrence.** Keep `events` separate from bookings. Use `event_sources` to attach external IDs and URLs. Import authorised APIs or feeds on a schedule, and let administrators create offline listings or enter information from an organiser link. Add a unique key over provider, source calendar, and external event ID. Keep possible cross-platform duplicates in a review queue. Let admins select the primary registration link, preserve manual overrides, and display the last successful sync in the admin area. A failed import keeps the previous listings. A cancelled event should reflect the source change after a successful sync. Imported external events only block the studio once an authorised person links a confirmed reservation. [Supabase scheduled jobs](https://supabase.com/docs/guides/cron)

| Source | First release | Later |
| --- | --- | --- |
| **Luma** | Bring in the Frenzy Works calendar with Luma’s iCal subscription or embed. A custom list can start with the feed, with manual edits for display details or all-day timings. | If the studio wants richer event records and quicker updates, evaluate Luma Plus for its calendar-scoped API and signed webhooks. Reconcile changes and cancellations against the calendar. [Frenzy Works on Luma](https://luma.com/frenzy.works) · [iCal](https://help.luma.com/p/ical-syncing) · [Events API](https://docs.luma.com/reference/get_v1-calendars-events-list) · [Webhooks](https://help.luma.com/p/webhooks) |
| **Offlyn** | Add events with the original booking links from the verified Frenzy Works host page. I found no public events feed or API in the host documentation, and the terms prohibit scraping. | Use a feed only if Offlyn supplies an authorized integration. [Frenzy Works on Offlyn](https://offlyn.life/h/frenzyworks) · [Host guide](https://offlyn.life/host-guide) · [Terms](https://offlyn.life/terms-and-conditions) |
| **Trove Experiences** | Add confirmed Frenzy Works events using per-event links from the partner. Trove publishes a Bengaluru collection. I found no public Frenzy Works feed. | Ask for a partner-provided calendar, export, or API if the collaboration becomes regular. [Bengaluru listings](https://troveexperiences.com/collections/upcoming/bangalore) · [Partnerships](https://troveexperiences.com/pages/partner-with-us) |
| **Offline and other organizers** | A leader or admin enters the event and chooses the registration link or contact method. | Add adapters when a provider supports an authorized feed. |

For an example of cross-listing, Frenzy Works’ AR Digital Fashion event appeared on both platforms. Keep one occurrence in Frenzy Works’ calendar and attach both source links. [Luma listing](https://luma.com/24mtsc4u) · [Offlyn listing](https://offlyn.life/e/arprojectionmapping)

## Data and rollout

| Area | Initial records |
| --- | --- |
| Identity and bookings | `profiles`, `communities`, `community_memberships`, `resources`, `space_reservations`, `audit_log` |
| Calendar | `events`, `event_sources`, `event_hosts`, `sync_runs` |
| Recognition and editorial | `accolades`, `artist_profiles`, `artist_event_links`, `artist_projects`, `media` |
| Partner discounts | `partners`, `offers`, with a separate restricted `offer_codes` table and optional `offer_redemptions` for Frenzy Works-issued codes. Confirm how partner-issued code usage is reported before promising limits or redemption analytics. |
| Marketplace | `seller_profiles`, `listings`, `listing_media`, `enquiries`. Record draft, submitted, published, paused, and sold states. Add order, payment, and transfer records only when Frenzy Works handles checkout. |

1. **Workbench and public site.** Choose a compass cog, settle touch and keyboard interactions, then publish approved studio information and a calendar with manual event entry. Add the community, accolades, spotlight, and partner content as records are ready.
2. **Leader booking and event sync.** Load approved community leaders and bookable resources. Test two requests for the same resource and time, revoked access, cancellations, and rescheduling. Enable each authorised event feed after update and cancellation behaviour is verified.
3. **Seller listings and enquiries.** Invite a small set of artists and members to submit listings. Route enquiries to sellers without exposing private contact details. Add pickup or shipping information and a way to report a listing.
4. **Optional checkout.** Decide who is the seller of record and who owns payouts, refunds, and fulfilment. If seller payouts are needed, confirm provider eligibility and onboarding. Plan for webhook replay, inventory holds, and refund reconciliation before switching on payments. [Razorpay Route eligibility and linked accounts](https://razorpay.com/docs/payments/route#eligibility-requirements)
