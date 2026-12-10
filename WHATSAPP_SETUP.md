# WhatsApp invoices: setup checklist

What it does: after a bill is saved, the cashier taps **Send on WhatsApp** and the
customer gets the GST invoice PDF on WhatsApp from the store number
**+91 91777 63376**, with the message:

> Your Origin Streets invoice ORS-2612-0001 for ₹1,250 is attached. Please keep it for your records.

The code is done and the server part is already deployed. What's left is the Meta setup below.

There are two tracks. Run them **at the same time**:

- **Part A (the client, the shop owner):** about 30 minutes today. Then Meta's verification runs in the background for 2–14 days.
- **Part B (you, the developer):** about 45 minutes. You test with Meta's free test number first. The store number is switched on last, in B7, and that's the only step with a decision to make.

---

## Part A: The client (shop owner)

### A1. The store number
- Bills will be sent from **+91 91777 63376**. Nothing changes on it until go-live (B7).
- For B7, keep the **phone with that number** at hand. Meta sends a code to it.

### A2. Create the Meta Business account
1. Go to **business.facebook.com** and log in with their own Facebook account.
2. Choose **Create a business portfolio** (it may say "Create account").
3. Business name: **Origin Streets**. It should match the name on the GST certificate.
4. Enter their name and the business email.

### A3. Add you as an admin (so you can do the rest)
1. In **business.facebook.com/settings**, go to **Users → People → Invite people**.
2. Enter **your** email and give **Full control (admin)**.
3. You accept the invite from your email.

### A4. Start business verification
1. In **business.facebook.com/settings**, go to **Security Center → Start verification**.
2. Upload the **GST certificate**. Udyam, a shop licence or a utility bill also work.
   - The name and address must match what they typed in A2.
3. Verify by **phone or email**. No website is needed.
4. It takes **2–14 days**. Until it's approved, they can still send to about **250 customers a day**, which is plenty to go live.

### A5. Add a payment card
1. Open **WhatsApp Manager** (business.facebook.com/wa/manage), then **Settings → Payment methods**. This appears after you finish B2.
2. Add a card. A **credit card** works most reliably. Turn on **online transactions** for the card in the bank app.
3. The cost is about **₹0.115 + GST per bill sent**. Meta bills the card directly in INR, with a GST invoice.

### A6. At the counter (shop staff)
- Ask: *"Shall I send the bill to your WhatsApp?"* Only send if the customer says yes. Meta requires the customer's consent.
- Pick or add the customer **with their phone number before saving the bill**. Bills with no phone don't show the Send button.
- Never use the automated bill sending for offers or promotions. Meta charges about 9x more for marketing messages and can block the number.

---

## Part B: You (developer)

### B1. Become a Meta developer
Go to **developers.facebook.com**, log in, and choose **Get started**. Verify your phone.

### B2. Create the app (gives you a free test number straight away)
1. Go to **developers.facebook.com/apps** and choose **Create app**.
2. Name it **Origin Billing**. Use case: **Connect with customers through WhatsApp**.
3. Business portfolio: **Origin Streets**. This works once you've accepted the invite from A3.
4. Open **WhatsApp → API Setup**. It shows:
   - a **test number** (the "From" number), and its **Phone number ID**
   - a **WhatsApp Business Account ID**
5. Under **To**, add **your own number** and verify it with the code. You can add up to 5 numbers for testing.

### B3. Create the message template
1. In **WhatsApp Manager**, go to **Message templates → Create template**.
2. Fill it in exactly like this:
   - **Category:** Utility
   - **Name:** `invoice_pdf`
   - **Language:** English
   - **Variable type:** Number
   - **Header:** Document. Upload any sample PDF.
   - **Body:**
     ```
     Your Origin Streets invoice {{1}} for ₹{{2}} is attached. Please keep it for your records.
     ```
   - **Sample values:** `{{1}}` = `ORS-2612-0001`, `{{2}}` = `1,250`
   - **Footer and buttons:** none
3. Submit it. Utility templates usually get approved in minutes to a few hours.

**Don't add any offer or promo text.** Meta would re-categorise the template as Marketing, which costs about 9x more.

### B4. Make a permanent token
The token on the API Setup page **expires in 24 hours**. Don't use it in the app.

1. In **business.facebook.com/settings**, go to **Users → System users → Add**.
   - Name: `origin-billing`
   - Role: **Admin**
2. Choose **Assign assets** and give it:
   - the **Origin Billing** app, with full control
   - **every WhatsApp account** under **WhatsApp accounts**, with full control. That includes the **Test WhatsApp Business Account** from B2.
   - Skip this and sending fails with *"Viewer cannot access the provided Paid Message Account"*.
3. Choose **Generate token**:
   - App: **Origin Billing**
   - Expiry: **Never**
   - Permissions: `whatsapp_business_messaging` and `whatsapp_business_management`
4. Copy the token. Meta shows it only once.

### B5. Hand the values over to Claude
Put these in `origin-streets-billing/.env`. That file is gitignored, so they stay off GitHub. Don't paste the token into chats.

```
WHATSAPP_TOKEN=<token from B4>
WHATSAPP_PHONE_NUMBER_ID=<test number's Phone number ID from B2>
```

Then tell Claude **"WhatsApp env is in"**. Claude will set the secrets in Supabase and test the send.

### B6. Test it
1. Make a bill for a customer whose phone is **your verified number** from B2.
2. Tap **Send on WhatsApp**.
3. The PDF should arrive within seconds.

### B7. Go live on the store number (+91 91777 63376)
The store number is on the **WhatsApp Business app** right now. Meta allows two ways to also send bills from it. **The client picks one.**

#### Option 1: Move the number to the API (free, about 30 minutes)
- **What changes:** the **WhatsApp Business app stops working on this number**. The shop can't chat from the phone anymore.
- **Customer replies:** when customers reply to a bill, nobody sees them, unless we later build a small chat inbox inside the billing app.
- **Cost:** only the ₹0.115 + GST per bill.

Steps:
1. On the store phone, back up the chats: **WhatsApp Business → Settings → Chats → Chat backup**.
2. Delete the WhatsApp account on that number: **Settings → Account → Delete account**.
3. In **WhatsApp Manager**, go to **Phone numbers → Add phone number**.
   - Number: **+91 91777 63376**
   - Display name: **Origin Streets**. Category: **Retail**.
   - Verify it with the code sent to the phone.
4. Copy the number's **Phone number ID** and put it in `.env` as `WHATSAPP_PHONE_NUMBER_ID`.
5. Tell Claude. Claude registers the number and switches the app over.
6. If the store number sits under a **different WhatsApp account** than the test number, create the `invoice_pdf` template again there, same as B3.

#### Option 2: Keep the WhatsApp app working ("coexistence", through a paid partner)
- **What changes:** the phone app keeps working, and bills come from the same number.
- **Customer replies:** they land in the phone app as normal.
- **Cost:** Meta only allows this through an approved partner, such as **AiSensy, Wati or Interakt**. That's about **₹1,500–3,000 a month**, plus a slightly higher price per bill.
- **What the phone app loses:**
  - broadcast lists stop working
  - all linked devices (WhatsApp Web, desktop) are logged out, and WhatsApp for Windows isn't supported
  - the WhatsApp Business app must be version **2.24.17 or newer**

Steps:
1. Sign up with the partner and use their **"connect existing WhatsApp Business app number"** option. You scan a QR code from the WhatsApp Business app.
2. Create the same `invoice_pdf` template in the partner's dashboard, same as B3.
3. Give Claude the partner's API key. Claude switches the send code to the partner, which is about half a day of work.

**Quick comparison:**

| | Option 1: Move to API | Option 2: Coexistence |
|---|---|---|
| Phone app on the store number | stops | keeps working |
| Monthly fee | none | ₹1,500–3,000 |
| Customer replies | not seen (inbox later) | in the phone app |
| Ready in | about 30 min after A2–A5 | 1–2 days |

If the shop **chats with customers** on this number every day, choose **Option 2**.

---

## Quick status board

| Step | Who | Blocks |
|---|---|---|
| A2 business account, A3 add you | Client | **everything**, so do these first |
| A4 verification | Client, then Meta | the 250 customers a day limit only |
| A5 card | Client | going live |
| B1–B4 app, template, token | You | testing |
| B5–B6 secrets and test | Claude | — |
| B7 Option 1 or 2 | Client decides, then you and Claude | going live |

## Good to know
- **"Sent" means Meta accepted the message, not that it was delivered.** If the customer isn't on WhatsApp, it fails quietly and isn't charged.
- **Re-sending:** the bill's page in **Bills** also has a **Send on WhatsApp** button.
- **Cancelled bills** can't be sent.
- **The QR on every bill** opens the shop's Instagram (instagram.com/streetsoforigin).
