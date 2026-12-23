export type BookingDraft = {
  title: string
  date: string
  showTime: string
  theater: string
  format: string
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const showDate = /(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\s+(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})(?:\s*[|,]?\s*(\d{1,2}):(\d{2})\s*(AM|PM))?/i
const formatLine = /^(?:[23]D(?:\s+.*)?|4DX.*|IMAX.*|DOLBY.*|ICE.*)$/i
const ignored = /^(?:M-?Ticket|E-?Ticket|Pick Up|Your bookings|Past bookings|Upcoming bookings|Booking history|View details|View Booking Info|Download ticket|Cancelled|Canceled|Refunded)$/i

/** Conservative draft extraction: no booking IDs, seats, payment details or prices are imported. */
export function parseBookingText(text: string): BookingDraft[] {
  const lines = text.split(/\r?\n/).map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean)
  const bookings: BookingDraft[] = []
  let previousDate = -1
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(showDate)
    if (!match) continue
    const month = months.indexOf(match[2].toLowerCase())
    const day = Number(match[1]), year = Number(match[3])
    const date = new Date(Date.UTC(year, month, day))
    if (month < 0 || date.getUTCMonth() !== month || date.getUTCDate() !== day) continue
    const before = lines.slice(Math.max(previousDate + 1, index - 4), index)
    const title = before.filter(line => !formatLine.test(line) && !ignored.test(line)).at(-1) || ""
    const hour = Number(match[4])
    const showTime = match[4] && hour >= 1 && hour <= 12 && Number(match[5]) < 60
      ? `${String(hour % 12 + (match[6].toUpperCase() === "PM" ? 12 : 0)).padStart(2, "0")}:${match[5]}` : ""
    const theater = lines[index + 1] && !showDate.test(lines[index + 1]) && !/^(Quantity|Booking|Amount|Ticket|Screen|Seat)/i.test(lines[index + 1]) ? lines[index + 1] : ""
    const cleanTitle = title.replace(/\s*M-?Ticket$/i, "").replace(/\s*\(([^()]+)\)$/, (suffix, content: string) => formatLine.test(content) ? "" : suffix).trim()
    bookings.push({ title: cleanTitle, date: date.toISOString().slice(0, 10), showTime, theater, format: before.find(line => formatLine.test(line)) || "2D" })
    previousDate = index
  }
  return bookings
}

/** Template contents stay inert; supplied markup is never mounted or executed. */
export function bookingHtmlToText(html: string): string {
  const template = document.createElement("template")
  template.innerHTML = html
  template.content.querySelectorAll("script,style,iframe,object,svg,img,link,meta").forEach(node => node.remove())
  const lines: string[] = []
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim()
      if (text) lines.push(text)
    } else node.childNodes.forEach(walk)
  }
  walk(template.content)
  return lines.join("\n")
}
