# SMS Provider Comparison: TextBee vs MSG91

**Prepared:** December 10, 2026  
**Use case:** Customer maintenance reminders and service-booking dealer alerts in India

## Recommendation

For a client-owned customer service sending SMS to up to 4,500 existing customers, **MSG91 is the better operational fit**, provided the client completes the required business messaging setup and confirms that the 30,000-SMS credits remain valid for the intended period. It avoids keeping a dedicated Android gateway phone online.

TextBee may be a reasonable alternative if the client already has a suitable Android phone and SIM, accepts responsibility for keeping it available, and confirms that its carrier plan and intended business use are suitable.

## Estimated volume

Assuming every customer has valid reminder dates and has consented to SMS:

- Filter/sponge change: 4 reminders per customer per year
- Annual service: 1 reminder per customer per year
- Maximum estimate: 4,500 × 5 = **22,500 SMS per year**
- Average: approximately **1,875 SMS per month**

Dealer booking alerts, retries, long messages, or messages split into multiple SMS segments add to this estimate. Actual reminder volume should be lower when customers lack consent or usable dates.

## Published price comparison

| Provider/plan | Published price | Capacity | Other costs and considerations |
|---|---:|---:|---|
| TextBee Free | $0 | 1 device; up to 300 messages/month and 50/day | Not enough for the estimated average. Requires an Android gateway device and SIM. |
| TextBee Pro, annual billing | $99.99/year | Up to 5,000 messages/month; up to 5 devices | Local taxes may apply. SIM/carrier plan and any handset cost are additional. |
| MSG91 India-to-India | 30,000 SMS listed at ₹5,400 + 18% GST = **₹6,372** | 30,000 message credits at the listed tier | No dedicated gateway phone/SIM. Confirm credit expiry, DLT onboarding requirements, and any related fees with MSG91. |

### TextBee conversion and price difference

For comparison only, the TextBee annual Pro fee converts to approximately **₹9,249** at **$1 = ₹92.50** (Frankfurter reference rate dated December 9, 2026). Local taxes and SIM/carrier costs are not included.

Compared with that base subscription, MSG91's listed 30,000-SMS tier is approximately **₹2,877 less** (₹9,249 − ₹6,372), before any TextBee SIM/carrier costs. This is not a guaranteed final-cost comparison: MSG91's credit validity and TextBee's carrier charges must be confirmed.

MSG91 describes its price as a volume tier, not a monthly subscription. The estimate assumes one 30,000-credit purchase can be used over the year. If credits expire sooner, the annual cost may be higher.

## Operational differences

### TextBee

- Uses an Android phone as an SMS gateway; the phone and SIM must remain available and able to send messages.
- Pro has a flat annual service price and a 5,000-message monthly limit.
- The client's carrier/SIM plan, device availability, and business-use terms affect the real cost and reliability.
- The project has a server-side TextBee adapter; select it with `SMS_PROVIDER=textbee` (secrets `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID`).
- Only one provider is active at a time; there is no automatic fallback to the other.

### MSG91

- Hosted SMS API; no dedicated Android gateway phone or sending SIM is needed.
- Charges by message-volume tier; MSG91's published India pricing lists 30,000 SMS at ₹0.18 each before GST.
- For Indian business messaging, the client should confirm Principal Entity (PE), sender/header, and approved template requirements with MSG91 and the relevant DLT portal.
- The project now has a server-side MSG91 Flow adapter. It sends only through client-approved DLT templates (registered as MSG91 Flows with `VAR1`/`VAR2`), so free-form text is not possible. Its request shape follows MSG91's documentation and has not been verified with a live call.

## MSG91 setup checklist

1. Have the client create/own the MSG91 account and approve the purchase and any onboarding costs.
2. Ask MSG91 to confirm the 30,000-credit validity period, sending limits, final taxes/fees, and the correct route for service reminders and dealer alerts.
3. Complete the business/DLT registration steps required for India, including the applicable Principal Entity, sender/header, and message-template approvals. MSG91's instructions require the approved DLT template information and matching sender details in its template setup.
4. Create approved templates for the filter reminder, annual service reminder, and dealer booking alert. Keep wording concise; changes to approved wording or variables may require template review.
5. Obtain the MSG91 API authentication key and the approved sender/template identifiers through the client's secure account.
6. Set `SMS_PROVIDER=msg91` and the three `MSG91_FLOW_ID_*` values in `functions/.env`, then store the Authkey as the `MSG91_AUTHKEY` secret (`firebase functions:secrets:set MSG91_AUTHKEY`). The adapter is already implemented and tested with mocked HTTP only. Store the API key only in Firebase Functions secrets/configuration; never put it in mobile code, Vite variables, Firestore customer documents, or source control.
7. Test only with client-approved numbers and templates, verify provider logs, then enable limited sending. Preserve SMS consent checks, opt-out handling, idempotency, and failure reporting.

## Sources and assumptions

- [TextBee pricing](https://textbee.dev/pricing)
- [MSG91 India SMS pricing](https://msg91.com/in/pricing/sms)
- [MSG91: create an SMS template for API use](https://msg91.com/help/template/how-to-create-flow-id-to-send-sms-via-api)
- [USD/INR reference rate](https://api.frankfurter.dev/v1/latest?from=USD&to=INR) — latest value used: December 9, 2026, 1 USD = ₹92.50.

Prices and provider requirements can change. The client should confirm final rates, credit expiry, taxes, and DLT setup directly with MSG91 before purchase. SMS will not be sent until provider configuration is implemented and explicitly enabled.


## Scheduling note
Reminders, retries and stock schedules are processed by one scheduled Cloud Function every 15 minutes. Cloud Scheduler needs the Firebase Blaze plan and may incur costs; see the README (*Cloud scheduler*) before deploying.
