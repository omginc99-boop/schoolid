# Brief — Class Hub, Navigator, Tracker, Bus, Parent & Teacher Dashboards, Fees

The agreed scope for the integrated build inside SchoolID. Sections 1–9 are
as briefed; **section 10 (Teacher Dashboard) was added 2026-12-10.**

Status column: **done**, **in progress**, **not started**, **blocked**.

| § | Area | Status |
|---|---|---|
| 1 | Class announcements | not started |
| 2 | Student group chat | not started |
| 3 | Homework | not started (data model exists) |
| 4 | What did I miss? | not started |
| 5 | School Map & Campus Navigator | not started |
| 6 | Student Tracker | not started (entry_logs exists) |
| 7 | School Bus Tracking and Alerts | blocked — needs a GPS source decision |
| 8 | Parent Dashboard | not started (Fees section done) |
| 9 | School Fees, Online Payments, Receipts | **done, pending Paystack keys** |
| 10 | Teacher Dashboard | not started |

---

## Ground rules

- Reuse existing auth, school and class membership, staff roles, guardian
  links, attendance, timetables, digital student IDs, QR scanning, fee
  records and design components. Preserve existing workflows.
- Permissions are enforced **server-side**, in Postgres RLS. The UI hides what
  you cannot do; the database prevents it.
- Persistent data, mobile-friendly screens, migrations where required.
- Demo data must be clearly identifiable. Document every external provider's
  configuration.
- **Do not fabricate** capabilities, statistics or partnerships anywhere this
  work surfaces publicly.

---

## 1. Class announcements

Private feed per class. Assigned teachers publish, edit and pin posts with
optional attachments. Unread counts. Teachers may request acknowledgement for
important notices, and choose which posts guardians can see. Student and
guardian acknowledgements are tracked **separately**. Use the existing
notification path.

## 2. Student group chat

Assigned teachers create class groups, manage membership, review reports,
moderate messages, lock discussions and archive groups. Students read and send
in groups they belong to. First release is teacher-managed groups only. Reuse
real-time messaging where available, otherwise reliable refresh and
pagination. Membership is checked for messages **and** attachments.

## 3. Homework

Teachers publish assignments with instructions, attachments and deadlines, and
affected users are notified when a published deadline changes. Students see
upcoming, overdue and submitted work, submit text or files, and see when work
was received. Teachers review submissions and leave **private** feedback. Use
the school's timezone; label late submissions. Guardians see their child's
assignments, deadlines and submission status.

*Existing:* `assignments`, `submissions` tables with score, feedback,
graded_by. *Missing:* attachments, deadline-change notification, timezone
handling, late labelling, guardian view.

## 4. What did I miss?

From recorded attendance, identify classes and dates missed and show the
teacher-published lesson notes, announcements and homework for them, with
links and deadlines. Teachers get an **Add catch-up note** action and can link
material to an earlier lesson date. Say so plainly when attendance is
unrecorded or nothing was published. Exclude drafts, private chats and other
students' information.

## 5. School Map & Campus Navigator

Authorised admins upload campus maps or floor plans and mark rooms,
landmarks, entrances, lifts and accessible paths. Students search a
destination, switch floors, and get directions from a chosen start using
school-configured routes; where no route exists, show the destination pin and
its building or floor. **Find my next class** uses timetable room data. A
**You are here** QR sign sets the start point and **must not record
attendance**. Support staff-only areas. Only label a route accessible when the
school has configured an appropriate path.

## 6. Student Tracker

Authorised staff see recorded attendance plus the student's latest approved
checkpoint event with time, location and source. Older records are clearly
labelled **previous check-ins**. Staff-operated ID scans at approved
checkpoints; audited manual check-ins and corrections. Schools may enable gate
check-in/out notifications to linked guardians. Admins control checkpoints,
staff permissions and retention.

**Hard limits:** recorded events only; a missed scan must **never**
auto-mark a student absent; a previous check-in must **never** be presented as
a live location.

## 7. School Bus Tracking and Alerts

**Setup:** transport admins configure vehicles, ordered routes, stops and
scheduled times; assign students to pickup and drop-off stops per run; assign
drivers or attendants. Transport staff get a trip roster and start/end trips.
GPS arrives from the school's vehicle tracking provider or an authorised bus
device.

**Guardian view:** their child's assigned bus on a map, relevant stop, last
update time, reliable ETA where available. Stale data is labelled **Last
reported location**. Access closes when the trip ends.

**Alerts:** Pickup approaching · Drop-off approaching · Bus running late ·
Delay changed or resolved · Child boarded · Child exited.

**Alert rules that matter:**
- Fresh GPS but no reliable ETA → proximity-zone approach alert, worded
  without an arrival time.
- Stop **order** governs approach alerts, so passing near a later stop sends
  nothing early.
- Stale GPS suppresses automatic ETA alerts; staff may post a confirmed delay.
- Nothing for passed or skipped stops, or ended trips.
- One approach alert per assigned stop per trip.
- Delay + approach due together for the same stop → combine. Boarding and exit
  stay separate.
- Offline scans keep their original timestamp, deduplicate on sync, support
  audited corrections, and send a clarification if a wrong alert already went out.
- **GPS must never trigger a boarding or exit confirmation.**
- Guardians see only their own child's bus and events. Other students'
  identities, rosters and stop assignments stay private.

*Existing:* `transport_routes`, `route_stops`, `transport_assignments`.
*Missing:* trips, GPS positions, geofences, the alert state machine, boarding
events, guardian preferences.

**Blocked on a decision:** where GPS comes from — a commercial tracker API, or
a driver phone app we build.

## 8. Parent Dashboard

Default home for signed-in guardians. Child switcher when more than one child
is linked; switching updates **all five sections together**.

| Section | Content |
|---|---|
| Attendance | Today's status, weekly summary, link to history. Distinguish present, late, absent, excused, not yet recorded. |
| Homework | Upcoming, overdue, submitted — class, deadline, instructions. |
| Class announcements | Pinned and recent guardian-visible posts, unread markers, acknowledgement actions. |
| My Child's Bus | Active trip, assigned stop, live or last reported location, ETA, alert history. |
| School Fees | Balance, next due, overdue, **Pay now**, history, receipts. |

**Needs your attention** collects time-sensitive items — approaching bus,
delay, overdue homework, notice awaiting acknowledgement, fee due soon. Each
item appears once and links straight to itself. Opening a notification for
another linked child switches to that child and opens the right record.

Same underlying records as the teacher, transport and finance views. Where a
feature is off or a child has no assignment for it, say so plainly.

## 9. School Fees, Online Payments and Downloadable Receipts — **DONE**

Shipped 2026-12-10. See the handoff section at the end of this document.

## 10. Teacher Dashboard — *added 2026-12-10*

A home screen for signed-in teachers covering the four jobs they do daily,
reusing the same records the parent, student and finance views read.

| Section | What the teacher does |
|---|---|
| **Today** | Their timetable for today with rooms, which registers are still unmarked, and what needs grading. |
| **Attendance** | Take or amend the register for any class they teach, straight from the dashboard. Existing `/dashboard/attendance` is the system of record. |
| **Announcements** | Post to a class feed (§1), pin, request acknowledgement, choose guardian visibility, and see who has acknowledged. |
| **Homework** | Assign work (§3) with instructions, attachments and a deadline; see submission counts; open the marking queue; leave private feedback. |
| **Group chats** | Create and manage class groups (§2), moderate and lock discussions, review reports, archive. |

Scoping rule: a teacher sees only the classes and subjects they are assigned
to via `class_subjects` or `classes.homeroom_teacher_id` — the same rule the
gradebook already uses. Nothing here grants a teacher access to a class they
do not teach.

Depends on §1, §2 and §3 being built first; the Today and Attendance sections
can ship ahead of them.

---

## Navigation

- **Class Hub** → Announcements, Group Chat, Homework, What did I miss?
- **Student menu** → School Map
- **Authorised staff area** → Student Tracker
- **Parent Dashboard** → the five sections above
- **Teacher Dashboard** → the five sections in §10

---

## Verification checklist (whole build)

1. Teacher posts an announcement, creates a group, assigns homework; an
   enrolled student reads, chats, submits, and finds the right catch-up
   material after a recorded absence.
2. Student gets directions to their next class. A map QR sets the start point
   **without** creating a check-in. A separate staff ID scan **does** create a
   checkpoint event.
3. Guardian sees the assigned bus and gets correct pickup and drop-off
   approach alerts. Repeated GPS and out-of-order stops send no duplicates or
   false alerts.
4. A delay triggers the right alert and revised ETA. Stale GPS suppresses
   automatic estimates; staff can post a confirmed delay; a material change or
   resolution updates the guardian.
5. Verified boarding and exit each send exactly one alert, including after
   offline sync. Ending the run closes the map and cancels pending approach
   alerts.
6. A guardian with two children switches between them with no mixing of
   attendance, homework, announcements, bus events or fees.
7. A test payment updates the right invoice and makes **one** PDF receipt. A
   duplicate callback creates no duplicate entry or receipt. Pending and
   failed payments leave the balance unchanged. A confirmed partial payment
   reduces it by the correct amount.
8. Unlinked guardians, unauthorised staff and users from another school cannot
   reach restricted records, live maps, checkout or receipts through copied
   links or direct requests.

---

## Handoff — §9 School Fees, Online Payments and Receipts

### What shipped

| File | Purpose |
|---|---|
| `supabase/migration-2026-12-10-fees-online-payments.sql` | Payment lifecycle, idempotency indexes, receipt numbering, school payment settings, corrected `apply_payment` trigger |
| `lib/paystack.ts` | Hosted checkout, server-side verification, HMAC-SHA512 webhook signature check, per-currency accounts |
| `lib/fees.ts` | `confirmPayment()` — the only path by which money becomes real |
| `app/api/fees/checkout/route.ts` | Starts a payment; recomputes the amount server-side |
| `app/api/webhooks/paystack/route.ts` | Authoritative confirmation path |
| `app/dashboard/fees/return/page.tsx` | Where the payer lands; confirms through the same path |
| `app/dashboard/fees/page.tsx` | Statement, Pay now, payment history, receipts |
| `components/fees/PayButton.tsx` | Full or part payment |
| `app/api/receipts/[paymentId]/route.ts` | A4 PDF receipt via `pdf-lib` |

### Design decisions worth knowing

- **The ledger stays append-only for users.** No RLS policy permits anyone to
  update a payment; only the service role used by the webhook can. Guardians
  never write to `payments`.
- **`apply_payment` counted every payment row and fired only on insert.** With
  pending rows that would mark an invoice paid the moment a parent opened
  checkout. It now counts `status = 'confirmed'` only and fires on update too,
  so a refund reopens the balance automatically.
- **Idempotency** is a unique index on `(provider, provider_reference)` plus a
  conditional update that only touches a still-pending row. Webhook retries
  and the browser return race safely; whichever loses reports the winner's
  receipt.
- **Amount and currency are re-checked against Paystack** before confirming. A
  tampered return URL or a replayed reference fails and is recorded on the row
  for finance.
- **Receipt numbers** are allocated by `next_receipt_number()`, which is
  atomic, so two parents paying in the same second cannot collide.

### What schools must configure

Set on Vercel (none of these are in the repo):

| Variable | Needed for |
|---|---|
| `PAYSTACK_SECRET_KEY` | The default account. Without it no payment can be taken. |
| `PAYSTACK_DEFAULT_CURRENCY` | Which currency that account charges. Defaults to `NGN`. |
| `PAYSTACK_SECRET_NGN` / `_ZAR` / `_GHS` / `_KES` / `_USD` | Optional per-currency accounts. Paystack settles one base currency per account, so a school billing in ZAR needs a ZAR account. |
| `PAYSTACK_WEBHOOK_SECRET` | Optional; the secret keys are tried if unset. |
| `SUPABASE_SERVICE_ROLE_KEY` | Already set. Required — checkout and the webhook refuse without it. |

Webhook URL to register in the Paystack dashboard:

    https://schools-id.com/api/webhooks/paystack

Per school, in the `schools` row: `allow_partial_payments`,
`min_partial_payment`, `pass_payment_fee_to_payer`.

### Not yet done in §9

- **Finance reconciliation view** — the data is all there and finance can see
  every payment on `/dashboard/fees`, but the dedicated reconciliation screen
  with provider settlement matching is not built.
- **Fee reminders in Needs your attention** — waits on §8.
- **Recording refunds from inside SchoolID** — refunds initiated in the
  Paystack dashboard are picked up by the webhook, but there is no in-app
  refund action.
- **End-to-end test against Paystack** — impossible until keys exist.
