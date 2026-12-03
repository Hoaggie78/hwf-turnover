# Turnover Calendar

**Every booking from Airbnb, VRBO and Booking.com in one list, back-to-back days flagged, and your cleaner emailed each morning with what's coming.**

A free Google Sheet for vacation-rental hosts, B&Bs and small inns. Paste in each listing's calendar link once. Every morning it reads them all, lists every turnover for the next 30 days, highlights days when the next guest arrives the same day, warns you about double bookings, and drafts an email to each cleaner with today's, tomorrow's and the rest of the week's cleans.

*Made by [Hoagie Work Force](https://hoagieworkforce.com), hands-on AI and automation help for small businesses in Humboldt County, California. The properties and cleaner in this guide are made up.*

---

## Contents

1. [The problem this fixes](#1-the-problem-this-fixes)
2. [What it does (and doesn't do)](#2-what-it-does-and-doesnt-do)
3. [What you'll see](#3-what-youll-see)
4. [Before you start](#4-before-you-start)
5. [Set it up, step by step](#5-set-it-up-step-by-step)
6. [Every day](#6-every-day)
7. [If something goes wrong](#7-if-something-goes-wrong)
8. [Questions people ask](#8-questions-people-ask)
9. [Safety and privacy](#9-safety-and-privacy)
10. [Ask Claude or ChatGPT for help](#10-ask-claude-or-chatgpt-for-help)
11. [Want it done for you?](#11-want-it-done-for-you)
12. [For builders](#12-for-builders)

---

## 1. The problem this fixes

- Hosts manually text cleaners after each booking, then worry whether the clean will be done on time. ([Hospitable](https://hospitable.com/how-to-automate-airbnb-cleaning))
- With more than one platform, bookings live in two or three places, and a back-to-back day is easy to miss until the next guest is at the door.
- Humboldt has many small lodging operators who don't need, or want to pay for, a big property-management system.

**Turnover Calendar puts every platform's bookings in one place and tells the cleaner every morning.**

---

## 2. What it does (and doesn't do)

**It does:**

- Read the **calendar export links** (iCal) from Airbnb, VRBO, Booking.com, Hipcamp and most other platforms, up to 3 per property.
- Add your **direct bookings** (friends, repeat guests, phone bookings).
- Ignore blocked dates ("Not available"), and count the same stay only once when platforms sync with each other.
- List every **turnover for the next 30 days**: date, property, who's leaving, when the next guest arrives, the cleaning window, and **BACK-TO-BACK** highlighted when the next guest arrives the same day.
- Warn you about **overlapping stays**, which are usually a double booking.
- **Every morning at 6:** one email per cleaner with **TODAY**, **TOMORROW** and **later this week**, plus your notes for each property. These are **saved as Gmail drafts** for you to send, or sent automatically if you choose.

**It doesn't:**

- Change anything on Airbnb or VRBO. Calendar links are read-only.
- Show guest names. Most platforms' calendar links just say "Reserved", for privacy.
- Pay the cleaner or track supplies.
- Cost anything.

---

## 3. What you'll see

**Turnovers:**

| Date | Weekday | Property | Guest leaving | Next guest arrives | Back-to-back? | Cleaner | Window |
|---|---|---|---|---|---|---|---|
| 2026-12-03 | Thursday | Redwood Hollow Cottage | Guest (Airbnb) | Guest (Airbnb), same day | **YES** | Rosa | Between 11 am and 3 pm |
| 2026-12-04 | Friday | Bay View Studio | Pat (direct) | Lee (direct), Monday 2026-12-07 | | Rosa | Any time after 10 am |
| 2026-12-06 | Sunday | Redwood Hollow Cottage | Guest (Airbnb) | Jordan (VRBO), same day | **YES** | Rosa | Between 11 am and 3 pm |

**The cleaner's morning email:**

> **2 turnovers today/tomorrow (1 back-to-back)**
>
> Hi Rosa,
>
> Coming up:
> - TODAY: Redwood Hollow Cottage. BACK-TO-BACK: between 11 am and 3 pm. Extra towels in the hall closet. Check the hot tub cover.
> - TOMORROW: Bay View Studio. Any time after 10 am.
>
> Later this week:
> - Sunday 2026-12-06: Redwood Hollow Cottage. BACK-TO-BACK…

---

## 4. Before you start

- [ ] **A Google account** (the Gmail you'll email the cleaner from).
- [ ] **A computer** for setup.
- [ ] **Each listing's calendar export link.** [Step 3](#step-3-add-your-properties) shows where to find them.
- [ ] **Your cleaner's email** and your check-out and check-in times.
- [ ] **About 15 minutes.**

No coding. Every step says exactly what to click.

---

## 5. Set it up, step by step

### Step 1: Make the sheet and add the script

1. Go to **[sheets.new](https://sheets.new)** and name it **Turnovers**.
2. Click **Extensions → Apps Script**. Click in the code, press **Ctrl+A** (**⌘+A** on a Mac) and delete it.
3. Open **[Turnover.gs](dist/Turnover.gs)**, click **Copy raw file** (two squares, top right), paste it in, and click **Save**.
4. Close that tab and **reload the sheet**. A **Turnovers** menu appears next to **Help**.

### Step 2: Turn it on

1. Click **Turnovers → Set up (first time)**.
2. **Authorisation required** → **OK** → pick your Google account.
3. **"Google hasn't verified this app"** → **Advanced** → **Go to … (unsafe)**. It's your own script; see [section 9](#9-safety-and-privacy).
4. Tick **Select all**, click **Continue**, then **Turnovers → Set up (first time)** again.

**Want to see it first?** Click **Turnovers → Load sample properties (demo)**.

### Step 3: Add your properties

On the **Properties** tab, one row per property. Get each **calendar export link**:

| Platform | Where to find the link |
|---|---|
| **Airbnb** | Calendar → pick the listing → **Availability** → **Connect calendars** (or "Connect to another website") → **Export calendar** → copy the link. |
| **VRBO** | **Calendar** → **Import/Export** → **Export** → copy the link. |
| **Booking.com** | **Rates & Availability** → **Sync calendars** → **Export calendar**. |

Platforms move these menus sometimes. If yours looks different, search the platform's help for **"export calendar"**.

Paste each link into **Calendar link 1, 2, 3**. Fill in the **Cleaner** name and email, your **Check-out time** and **Check-in time**, and **Notes for the cleaner** (where linens are, hot tub, trash day). **Never put lock codes here**: text those.

### Step 4: Check it

Click **Turnovers → Refresh calendars now**, then look at the **Turnovers** tab.

---

## 6. Every day

Nothing. At 6 a.m. it re-reads every calendar and, by default, puts an email for each cleaner in your **Gmail Drafts**. Read it and press **Send**. Once you trust it, set **Cleaner emails** to **Send** on the Settings tab.

Add any off-platform stays to **Direct bookings** (Property, Guest or note, Arrives, Leaves).

---

## 7. If something goes wrong

| What you see | What it means | What to do |
|---|---|---|
| No **Turnovers** menu | Not reloaded, or script not saved. | Reload; check Extensions → Apps Script. |
| "Google hasn't verified this app" | Normal for your own script. | **Advanced → Go to … (unsafe)**, tick **Select all**, **Continue**. |
| "couldn't read … calendar" | The link is wrong, or it's an *import* link. | Copy the **export** link again; **Refresh calendars now**. |
| "a calendar link must start with https://" | Part of the link is missing. | Copy the whole link. |
| "… overlaps … Possible double booking!" | Two stays at one property at the same time. | Contact the platform right away; check every platform imports the others' calendars. |
| A booking is missing | Blocked as "Not available", or from a platform you haven't linked. | Add that platform's link. |
| A turnover shows up late | Platforms update their links every few hours. | **Refresh calendars now**; the morning run catches it. |
| No cleaner email | No cleaner email on Properties, Settings is Off, or nothing this week. | Fill it in; look in **Gmail → Drafts**. |

Still stuck? Email **contact@hoagieworkforce.com** or call or text **(707) 502-2302**.

---

## 8. Questions people ask

**Does it cost anything?** No.

**Why does it say "Guest" instead of names?** Airbnb's calendar link doesn't share names, for privacy. Direct bookings show what you type.

**Two cleaners?** Put each property's own cleaner on its row. Each cleaner gets one email with just their properties.

**Can the cleaner see the sheet?** Only if you share it. The email is usually enough.

**Is this the same as syncing calendars between platforms?** No. Keep doing that on the platforms (each imports the others' links) to prevent double bookings. This sheet just reads them all for you and your cleaner.

---

## 9. Safety and privacy

- **Calendar links are read-only.** The sheet can't change a booking.
- **Keep calendar links private.** Anyone with one can see when your place is booked. Share the sheet only with people you trust.
- **Never put door or lockbox codes in the sheet or the notes.** Text them.
- **Emails start as drafts**, so nothing goes to a cleaner until you've read it.
- **What the script can do:** read this sheet, download the calendar links you paste, write Gmail drafts (or send, if you choose), and run once a morning. You can read every line in [`dist/Turnover.gs`](dist/Turnover.gs).
- **Why Google says "unverified":** Google only verifies apps published for the public. A script you paste into your own sheet never is.

---

## 10. Ask Claude or ChatGPT for help

Add the free **Turnover Calendar helper** to Claude or ChatGPT. It helps you **find each platform's calendar export link**, writes a **room-by-room cleaner checklist** from your notes, drafts guest messages for back-to-back days, and tells you what to do about a double booking. Two-minute instructions: **[ai/README.md](ai/README.md)**.

---

## 11. Want it done for you?

**Hoagie Work Force** can set this up for all your properties and cleaners, switch the morning email to a text message, add automatic guest messages, and build your [guest page](https://github.com/Hoaggie78/hwf-guest-page).

It's an **HWF-101 "Take a chore off your plate"** job: a fixed price agreed in writing first, with 30 days of free fixes.

**[Book a free session](https://hoagieworkforce.com/#contact)** · call or text **(707) 502-2302** · **contact@hoagieworkforce.com**

---

## 12. For builders

| File | What it does |
|---|---|
| `src/Core.js` | iCal parsing (folded lines, all-day dates, escapes), blocks, merging feeds and direct bookings, de-duplication, double-booking detection, turnovers with back-to-back and windows, cleaner emails. Unit-tested. |
| `src/Sheet.js` | Menu, tabs, fetching links, the 6 a.m. trigger, Gmail drafts (or send). |
| `src/Sample.js` | Made-up properties with sample iCal built relative to today. |
| `dist/Turnover.gs` | The one file to paste (`npm run bundle`). |
| `ai/` | Claude skill and ChatGPT GPT (`npm run build-ai`). |

```sh
npm test
```

Issues and pull requests are welcome.

## License

[MIT](LICENSE): free for anyone to use, change and share, including in a business.
