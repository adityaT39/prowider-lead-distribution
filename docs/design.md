# Design

How the database, the lead distribution and the payment webhook work, and why.

## Database

PostgreSQL holds all state, including the allocation rules and the rotation. A restart loses nothing.

| Table               | Holds                                     | Rule that the database enforces                              |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------ |
| `services`          | 3 services and their rotation position    | Unique name                                                  |
| `providers`         | 8 providers, quota use, subscription date | `quota_used` stays between 0 and `monthly_quota`             |
| `provider_services` | Who offers what: mandatory or rotating    | Each place in a rotation is used once                        |
| `leads`             | Customer enquiries                        | Unique `(mobile_number, service_id)`; pending needs a reason |
| `lead_assignments`  | Which provider received which lead        | Primary key `(lead_id, provider_id)`                         |
| `notifications`     | The email for each assignment             | Primary key `(lead_id, provider_id)`                         |
| `payments`          | Subscription payments and their status    | Belongs to a provider                                        |
| `payment_events`    | History of signed webhook events          | The gateway's event id is the primary key                    |
| `mail_server`       | Whether the simulated mail server is down |                                                              |

Total leads are counted from `lead_assignments`. The remaining quota comes from `quota_used` and
`quota_month`. When `quota_month` is an earlier month, nothing is used yet, so no scheduled job is
needed to start a new month. Months change at midnight in India.

## Lead distribution

| Service   | Always receives the lead  | Take turns for the other places      |
| --------- | ------------------------- | ------------------------------------ |
| Service 1 | Provider 1                | Two of Providers 2, 3, 4             |
| Service 2 | Provider 5                | Two of Providers 6, 7, 8             |
| Service 3 | Provider 1 and Provider 4 | One of Providers 2, 3, 5, 6, 7 and 8 |

For every new lead:

1. **Mandatory providers.** All of them must be active and have quota left. If one does not, the lead
   stays pending with the reason. A mandatory provider is never replaced.
2. **Rotation.** Each service remembers the rotating provider that it served last. The next lead
   continues after it and wraps around at the end. Inactive and full providers are skipped.
3. **All or nothing.** If fewer than three providers are available, the lead stays pending with the
   reason, and nobody is assigned.
4. **Save.** The assignments, the quota use and the new rotation position are saved together.

For example, Service 1 leads go to Providers 1, 2, 3, then 1, 4, 2, then 1, 3, 4, and then the cycle
starts again. No randomness is involved, so the result is fair and can be predicted.

Pending leads are allocated by the same code when someone presses **Retry pending allocations** on
`/test-tools`.

The choice itself is a pure function in `src/server/allocation/choose-providers.ts`. The database
work around it is in `allocate-lead.ts`.

## Simultaneous requests

Saving a lead, choosing its providers and counting their quotas happen in one transaction.

- **Duplicate enquiries:** the lead is inserted with `ON CONFLICT DO NOTHING` on the unique
  constraint. There is no separate lookup first, so two requests cannot both pass it.
- **Rotation and quotas:** the transaction locks the service row, then its provider rows
  (`SELECT … FOR NO KEY UPDATE`). Leads that compete for the same providers wait for each other, so
  none of them decides on old data.
- **Deadlocks:** every transaction locks the provider rows in the same order. If PostgreSQL still
  reports a deadlock, the transaction runs again, up to three times.
- **Safety net:** the database constraints above reject an eleventh lead or a second assignment even
  if the application had a bug.

The integration tests send 20 simultaneous leads for one service and 60 mixed ones, and then check
every rule.

## Payment webhook

`POST /api/subscribe` only creates a pending payment. Nothing in the browser can activate a
subscription. Only a signed event at `POST /api/webhook/payment-success` can.

- **Signature:** the gateway signs the exact request body with HMAC-SHA256 and a shared secret. The
  server calculates the same signature and compares the two in constant time, before it reads the
  body. A wrong signature gets 401 and changes nothing.
- **Idempotency:** in one transaction, the server locks the payment, inserts the event under the
  gateway's event id, and applies it. The id is the primary key, so only one copy can be inserted,
  even when copies arrive together. Every other copy is counted, gets 409 and changes nothing.
- **One result per payment:** a settled payment never changes again. A different event for it is
  recorded as ignored, so it cannot restore the quota a second time.
- **Success:** the payment, the subscription and the quota of 10 change together or not at all.
- **Failure:** a `payment.failed` event records the reason. The subscription and quota stay the same.

## Notifications and recovery

The notification for each provider is saved in the same transaction as the assignment. The emails go
out after that transaction, so a failed email cannot lose the lead.

A failure is stored with its error and number of attempts. **Retry failed notifications** on
`/test-tools` sends only what is unsent. It never touches leads, assignments or quotas. Row locks
stop two retries from sending the same email. In the rare case that saving the result fails after an
email went out, a retry sends that email again: better twice than never.

Emails are simulated: sending one writes a log line. **Make emails fail** stops the simulated mail
server.

## Automatic dashboard updates

The dashboard asks the server for the latest data every three seconds. Polling needs no permanent
connection, so it works on serverless hosting. It pauses while the browser tab is hidden and
refreshes as soon as the tab is visible again.

## Readings of the assignment

Where the assignment leaves a detail open, the application works like this:

- The same mobile number is blocked for the same service for good, also while its lead is pending.
- Mobile numbers are Indian. `+91`, a leading `0`, spaces and dashes are accepted, and ten digits are
  stored.
- A successful payment restores the full quota for the current calendar month.
- Providers receive leads without a subscription. The subscription only restores the quota.
- The dashboard is open to visitors, because the assignment asks for one common dashboard. Only
  `/test-tools` needs a password.
