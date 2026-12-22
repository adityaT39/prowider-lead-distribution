# API

All bodies are JSON. Errors contain a `message` that can be shown to a person.

## `POST /api/enquiries`

Saves an enquiry and distributes it to three providers.

```json
{
  "customerName": "Asha Rao",
  "mobileNumber": "9876543210",
  "city": "Pune",
  "serviceId": 1,
  "description": "Two rooms to pack and move."
}
```

| Status | Meaning                                                                   |
| ------ | ------------------------------------------------------------------------- |
| 201    | `{ "id": 12, "status": "ALLOCATED" }`, or `"PENDING"` when it has to wait |
| 400    | A field is not valid. `fieldErrors` has a message for each one            |
| 409    | This mobile number already has an enquiry for this service                |
| 500    | Nothing was saved. Try again                                              |

## `GET /api/dashboard`

Returns `{ "providers": [...] }` with all eight providers, their quotas and their leads. Every
parameter is optional:

| Parameter   | Meaning                                              |
| ----------- | ---------------------------------------------------- |
| `search`    | Text in the name, mobile number, city or description |
| `serviceId` | Only leads for this service                          |
| `page-3`    | The page of leads to show for Provider 3             |

## `POST /api/subscribe`

Creates a pending payment for `{ "providerId": 1 }`. It activates nothing.

| Status | Meaning                                     |
| ------ | ------------------------------------------- |
| 201    | `{ "paymentId": "…", "status": "PENDING" }` |
| 400    | The body has no valid `providerId`          |
| 404    | The provider does not exist                 |

## `POST /api/webhook/payment-success`

Receives events from the simulated payment gateway, for successful and failed payments.

```json
{ "id": "evt_1", "type": "payment.succeeded", "paymentId": "…" }
{ "id": "evt_2", "type": "payment.failed", "paymentId": "…", "reason": "Card declined." }
```

The header `x-webhook-signature` must be `sha256=` followed by the HMAC-SHA256 of the exact body, in
hexadecimal, made with `PAYMENT_WEBHOOK_SECRET`:

```bash
body='{"id":"evt_1","type":"payment.succeeded","paymentId":"<paymentId>"}'
signature=$(printf '%s' "$body" | openssl dgst -sha256 -hmac "$PAYMENT_WEBHOOK_SECRET" | sed 's/.*= //')
curl -X POST http://localhost:3000/api/webhook/payment-success \
  -H "x-webhook-signature: sha256=$signature" -d "$body"
```

| Status | `outcome`           | Meaning                                                  |
| ------ | ------------------- | -------------------------------------------------------- |
| 200    | `applied`           | The event settled the payment                            |
| 200    | `already-settled`   | Another event settled the payment first. Nothing changed |
| 400    | `invalid-event`     | The signature is right, but the event is not valid       |
| 401    | `invalid-signature` | The signature is missing or wrong                        |
| 404    | `unknown-payment`   | The payment does not exist                               |
| 409    | `duplicate`         | This event was processed before. Nothing changed         |
| 500    | `error`             | Nothing was saved. Send the event again                  |

## `GET /api/health`

Returns the running commit and the number of services and providers, or 503 when the database cannot
be read.
