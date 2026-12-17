> **Update:** this report predates the MSG91 adapter and the 15-minute cloud scheduler. Statements below that there is no background scheduler or only TextBee are superseded by the README.

# Water Shell: SMS Reminders, Dealer Alerts, Stock Scheduler & Customer Import

**Change report and proof of work** · 9 December 2026

---

## 1. Summary

Five features were added to the existing Water Shell app, using the frameworks and structure already in place (Expo mobile app, Vite/React admin panel, Firebase Functions, Firestore):

| # | Feature | Where it shows up |
|---|---------|-------------------|
| A | SMS reminder every 3 months for a sponge/filter change | Admin → **SMS Reminders** |
| B | SMS reminder once a year for service | Admin → **SMS Reminders** |
| C | SMS to an approved nearby dealer when a customer books a service | Automatic; result shown in **Service Desk** and the SMS delivery log |
| D | Scheduling future stock changes (e.g. "+40 units arriving tomorrow") | Admin → **Inventory** → *Schedule* |
| E | Importing previous customers from a CSV file | Admin → **Customer Import** |

**Current status:**

| Item | Status |
|------|--------|
| Built and tested locally | Done: 61 new automated tests pass; the admin build and mobile typecheck pass |
| Deployed | **Not deployed.** The Cloud Functions, Security Rules and the new index still need to be deployed |
| SMS sending | **Not active.** No SMS provider credentials have been supplied, so messages are held as *Not configured* |
| Real SMS sent | **None.** No messages were sent and no provider was contacted during development |

---

## 2. What changed, feature by feature

### D. Stock scheduler (no cloud scheduler)

- From the Inventory screen, an admin can **schedule, edit, reschedule or cancel** a future stock change for any product.
- Before the scheduled time the incoming units are **not shown as available**. After it, the new stock appears consistently in the admin panel, the mobile catalog, product page, cart, checkout and the online-payment stock check.
- The existing immediate stock edit still works. If an admin types a new count, it takes priority over any scheduled change that was already due, so an old schedule can't add stock twice.
- The existing stock levels are kept: 0 units = out of stock, 1–15 = limited, more than 15 = in stock.
- **Issue fixed along the way:** the online-payment stock check used a bundled product file and ignored stock changes made in the admin panel. It now reads the live stock.

**Screenshot 1: Inventory with scheduled changes.** "Sample RO+UV Purifier 8L" has 0 units and stays *Out of Stock* even though +40 units are scheduled for tomorrow, because scheduled units aren't counted until their time.

![Inventory with scheduled stock changes](screenshots/01-inventory-scheduled.png)

**Screenshot 2: The schedule dialog.** The admin enters the units, the effective date/time and an optional note. The dialog states that there is no background scheduler.

![Schedule stock change dialog](screenshots/02-inventory-schedule-dialog.png)

### E. Previous-customer CSV import

- Upload a CSV, review a **preview with row-level errors**, then import. A final summary shows **imported / updated / skipped / invalid** counts.
- Error messages name only the line and column and never repeat the customer's data.
- The same phone number appearing twice in one file is skipped. Re-importing a phone number that already exists updates that customer rather than creating a duplicate.
- Imported customers are stored **separately from app accounts**. No logins are created, and SMS consent is only recorded when the file explicitly says `yes`.
- Supported dates: installation date, last sponge/filter change, and last completed service.
- A template CSV can be downloaded from the screen.

**Screenshot 3: Import preview.** In this sample file, 4 rows are ready to import, 1 row is invalid (with each problem listed), and 1 row is a duplicate. The *Reminders* column shows which customers qualify for SMS reminders and why the others don't ("No consent", "No recorded date").

![Customer import preview](screenshots/03-customer-import-preview.png)

### A & B. Filter and annual service reminders

- **Filter/sponge:** every 3 months from the last recorded filter change, or from the installation date if that's the only date.
- **Annual service:** every 12 months from the last completed service, or from the installation date. When a service booking is marked *Completed*, the next due date moves forward automatically.
- Dates are **never guessed**. A reminder is only created when there is a recorded date **and** explicit SMS consent. Consent and opt-out are checked again just before each message is sent.
- An overdue reminder is sent **once**, not repeatedly. Each message can only ever be queued once, so duplicates aren't possible.
- Admins can **pause, resume, cancel**, or record a customer's **opt-out**, which stops all of that customer's reminders.

### C. Dealer SMS after a service booking

- When a customer books a service, the system looks for an **approved, active dealer**, first in the same PIN code and then in the same service zone. Test or mock dealers are never used.
- The assigned dealer, or "no approved dealer matched", is recorded on the booking and shown in the Service Desk.
- The dealer SMS contains only a booking reference, the service type, the PIN code and the preferred time. It does **not** include the customer's name, phone number or address.
- The customer's booking **always succeeds**, even if no dealer matches or the SMS can't be sent.

**Screenshot 4: SMS Reminders page.** The page shows the reminder list with pause/resume/cancel/opt-out actions, and the delivery log. Both messages show *Not configured* because no SMS credentials exist yet. Phone numbers are masked.

![SMS reminders and delivery log](screenshots/04-sms-reminders.png)

### Security

- Customer data and SMS records can only be read by **trusted administrators**, and this is enforced in the database rules, not just by hiding screens.
- **Gap closed:** the existing admin check trusted any account with an `@aquapure.com` email address, even if the email was **never verified**, so anyone could register one. For the new customer and SMS data, and for granting admin rights, the email must now be verified (or the account must already be a set-up admin).
- Only the server can mark an SMS as sent; the app and admin panel cannot.
- SMS provider credentials are read only on the server and never appear in the app, the admin panel or the code.

---

## 3. Proof of work: tests and builds

**Screenshot 5: New automated tests, 61 passed, 0 failed.** These cover reminder dates and duplicate prevention, consent and opt-out, the SMS retry limits, dealer matching, the stock scheduler (before/after the effective time, reschedule, cancel, multiple schedules) and CSV validation and duplicates. They run offline with no real SMS or database. *(The yellow Node warning in the middle is a harmless notice about module format, not a failure.)*

![Automated test output](screenshots/05-tests-output.png)

**Screenshot 6: Admin production build succeeds, mobile typecheck passes (no errors), backend tests 5/5 pass.**

![Build and typecheck output](screenshots/06-build-typecheck-output.png)

| Check | Result |
|-------|--------|
| New tests (`npm run test:sms-stock`) | ✅ 61 passed, 0 failed |
| Admin production build | ✅ Built |
| Mobile typecheck | ✅ No errors |
| Mobile lint on changed files | ✅ Clean |
| Backend tests | ✅ 5 / 5 |
| Existing test suites (7 suites) | ✅ All pass |
| Database security-rule tests (written, including new cases) | ⚠️ **Not run.** The Firebase emulator isn't installed on this machine |
| 4 older test suites that need the `tsx` tool | ⚠️ **Not run.** The tool isn't installed. This is not caused by these changes |

### How the screenshots were made

- **Screenshots 1–4** are the **real admin screens** from this code, opened in a browser. Because there are no admin login credentials and nothing is deployed, the database connection was replaced with **sample data** for the screenshots. Every UI screenshot carries an orange banner saying so. The names, numbers and dates shown are samples, not real customers or stock.
- In Screenshot 3, the validation results (errors, duplicates, reminder eligibility) are produced by the real import logic running on a sample file.
- **Screenshots 5–6** are the actual command outputs from this machine, rendered as images.

---

## 4. What is needed from you

1. **SMS provider:** approval to use TextBee and its API key and device ID. These are added on the server only (`functions/.env`, which is never committed). Until then nothing is sent; messages wait as *Not configured* and can be delivered later.
2. **Deployment:** deploy the Cloud Functions, the updated database rules, and the new database index. SMS, reminders and dealer matching don't run until then.
3. **Admin accounts:** admins need a verified `@aquapure.com` email, or must be set up with the existing `create-admin` script.
4. **App customer consent:** the mobile app has no screen yet where customers can agree to SMS. Until one is added, reminders apply only to imported customers who consented in the CSV. (It wasn't added because the brief was not to change anything else.)

---

## 5. Limitations

- **No automatic timer.** As requested, no cloud scheduler was added:
  - Due reminders are sent when an admin presses **"Run due reminders & retry SMS"**, or when a service booking is created or completed. Reminders can therefore be **delayed** until someone does this; exact-time delivery is not guaranteed.
  - A scheduled stock change takes effect the next time the stock is viewed, not at the exact minute if nobody is using the app. Until then the catalog, cart and checkout still calculate the correct stock.
- **"Sent" means the SMS provider accepted the message.** It is not proof that the customer's phone received it.
- **Retries:** failed messages are retried at most 3 times. A message interrupted mid-send is not retried automatically, to avoid sending it twice; an admin can review it.
- **Branding:** the new SMS messages start with "Water Shell:" and point customers to the Water Shell app. They don't include a phone number, because the old "1800-AQUAPURE" line in the email templates may not be a real Water Shell number. Some older parts of the project, such as the order emails and the internal docs, still say "AquaPure"; they weren't changed.
- **Cash-on-delivery orders** are saved directly by the app and have no server-side stock check. This was already the case before these changes.

---

## 6. Files changed

**New**
- Backend: `functions/services/smsLogic.js`, `smsProvider.js`, `smsJobs.js`, `stockSchedule.js`
- Admin: `features/customers/` (import page and CSV validation), `features/sms/SmsRemindersPage.tsx`, `services/stockSchedule.ts`, `stockScheduleService.ts`, `useDueStockSchedules.ts`, `smsReminderDates.ts`, `legacyCustomerService.ts`, `smsAdminService.ts`
- Mobile: `services/stockSchedule.ts`
- Tests: `tests/stock_schedule`, `sms_reminders`, `dealer_matching`, `legacy_csv_import` (`.test.mjs`) and `tests/helpers/fakeFirestore.mjs`

**Updated**
- `firestore.rules`, `firestore.indexes.json`, `functions/index.js`, `functions/.env.example` (empty placeholders only)
- Admin: `App.tsx`, `AdminLayout.tsx` (two new menu items), `InventoryPage.tsx`, `ProductsPage.tsx`, `ServicePage.tsx`, `types/index.ts`
- Mobile: `productsService.ts`, `types/index.ts`
- `package.json` (new `test:sms-stock` script), `README.md`, `tests/firestore-rules.test.mjs`

No commits were made, and no author or contributor information was changed.
