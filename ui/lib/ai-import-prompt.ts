// Prompt users paste into an AI assistant that has their Gmail connected
// (ChatGPT, Claude, Gemini, ...). BookMyShow and District have no
// purchase-history export, but every booking sends a confirmation email,
// so the mailbox is the export. The assistant returns JSON in the shape
// the bulk dialog's AI import tab parses.
export const AI_IMPORT_PROMPT = `You are helping me import my movie watch history into MediaVerse, a movie tracking app. My Gmail contains confirmation emails for every movie ticket I have ever booked on BookMyShow and District. Your job is to find all of them, extract the details, and give me JSON I can import.

STEP 1 — FIND EVERY BOOKING EMAIL
Search my Gmail with each of these queries, one by one:
  from:tickets@bookmyshow.com
  from:bookmyshow.com (subject:ticket OR subject:booking)
  from:district.in
  (bookmyshow OR district) "booking is confirmed"
Older bookings may be on Paytm (District took over Paytm's movie ticketing), so also try:
  from:paytm.com (movie OR ticket)
Page through ALL results for every query, not just the first page. Keep going until there are no more results. I may have hundreds of bookings going back many years — I want all of them.

STEP 2 — READ EACH EMAIL FULLY
Open every matching email and read the full body, not just the preview snippet. If an email body is missing details, check its attachments (ticket image or invoice PDF) for the missing fields.

Only include MOVIE bookings. Skip concerts, sports, plays, comedy shows, events, dining/table bookings, gift cards, offers, and marketing emails.

STEP 3 — EXTRACT THESE FIELDS FOR EACH BOOKING
- title: the movie name only. Strip certificate ratings like (A), (U), (U/A), (UA 13+), (S). Strip language and format tags from the title, e.g. "Leo (Tamil) (2D)" becomes "Leo", "Jailer - Tamil" becomes "Jailer", "Avatar: The Way of Water (3D) (English)" becomes "Avatar: The Way of Water". Keep the real title exactly, including subtitles after a colon.
- date: the SHOW date (the day the movie plays), in YYYY-MM-DD format. Never use the booking date or the email date — advance bookings are often made days before the show.
- theater: "Theatre Name, City", e.g. "Broadway Cinemas, Tiruppur". Remove screen-brand tags in brackets from the name, e.g. "Broadway Cinemas: Tirupur (VIVID)" becomes "Broadway Cinemas, Tiruppur". Do not repeat the city twice.
- format: the screening format if the email states one. Use one of: IMAX, Dolby Cinema, EPIQ, PXL, 4DX, ScreenX, 3D, 2D. If the format is something else (VIVID, PRIME, MX4D, IMAX 3D, ...), write it as stated. Premium format beats 3D/2D. If no format is stated anywhere, use 2D.
- ticket_cost: what I actually paid per ticket = "Amount Paid" divided by the number of tickets, rounded to the nearest whole number. A plain number, no commas or currency symbol. If the ticket was free or complimentary, use 0.
- food_cost: if the order summary lists food & beverages, that amount divided by the number of tickets, rounded to a whole number. Otherwise 0.
- currency: "INR" (use the actual currency code if a booking was in another country).
- show_time: show start time in 24-hour HH:MM format, e.g. 03:30pm becomes "15:30", 11:45am becomes "11:45".

STEP 4 — CLEAN-UP RULES (important)
- Dedupe by Booking ID / Confirmation number. The same booking often appears in several emails (confirmation, resend, reminder, invoice). Each booking ID becomes exactly ONE entry.
- Exclude cancelled bookings. If any email says a booking was cancelled or refunded, remove that booking entirely, including its original confirmation email. Also exclude failed transactions.
- Do NOT merge repeat viewings. Same movie on different dates, or even two shows on the same day with different booking IDs, are separate entries — rewatches count.
- Never invent data. If a field is genuinely missing from the email, use null rather than guessing.
- If you cannot tell whether an email is a movie booking or something else, leave it out of the JSON and list it in your summary instead.

STEP 5 — OUTPUT
First give me a JSON array in a single code block. One object per booking, sorted oldest show first, with exactly these keys:
[
  {
    "title": "DC",
    "date": "2026-08-25",
    "theater": "Broadway Cinemas, Tiruppur",
    "format": "VIVID",
    "ticket_cost": 163,
    "food_cost": 0,
    "currency": "INR",
    "show_time": "15:30"
  }
]
ticket_cost and food_cost are numbers, everything else is a string (or null when missing). No extra keys, no comments inside the JSON.

After the code block, give me a short summary:
- How many booking emails you found and how many entries you produced.
- Anything you skipped and why (cancelled, not a movie, duplicates removed, unsure).
- Any entries with a future show date, and any where a field was missing or you were unsure about the movie title.

Before you finish, double-check: did you page through every search result, or did you stop early? If you hit a limit on how many emails you can read, tell me the date range you covered so I can ask you to continue with the rest.`
