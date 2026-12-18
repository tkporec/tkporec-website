// Croatian HUB3 (2D barcode, PDF417) payment payload builder - EUR.
// Spec: https://hub.hr/sites/default/files/inline-files/2DBK_EUR_Uputa_0.pdf

export const RECIPIENT = {
  name: 'Triatlon klub Poreč',
  address: 'Nikole Tesle 16',
  city: '52440 Poreč',
  oib: '19668660829',
  iban: 'HR2523900011101547329',
  model: 'HR99',
  description: 'Donacija za rad TK Poreč',
}

export const IBAN_DISPLAY = 'HR25 2390 0011 1015 4732 9'
export const DONATION_URL = 'https://tkporec.hr/donacije'
export const CONTACT_EMAIL = 'tkporec@gmail.com'

// Shared bwip-js options (browser and Node checks use exactly the same ones).
// `raw` = the text is a list of PDF417 data codewords (see hub3BarcodeText),
// so the whole UTF-8 payload is forced into byte (binary) compaction.
export const BWIP_OPTIONS = {
  bcid: 'pdf417',
  raw: true,
  columns: 9,
  eclevel: 4,
  rowmult: 3, // row height : module width = 3 : 1
  paddingwidth: 12,
  paddingheight: 12,
  backgroundcolor: 'FFFFFF',
  barcolor: '000000',
}

export const MAX_CENTS = 9999999999999 // 99 999 999 999,99 EUR

/** Parses "12,50", "12.5", "7" into integer cents; null if invalid. */
export function parseAmountToCents(str) {
  if (typeof str !== 'string') return null
  const s = str.trim().replace(/\s/g, '')
  const m = /^(\d{1,11})(?:[.,](\d{1,2}))?$/.exec(s)
  if (!m) return null
  const cents = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0') || 0)
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) return null
  return cents
}

export function formatCents(cents) {
  const euros = Math.floor(cents / 100)
  const rest = String(cents % 100).padStart(2, '0')
  return `${euros},${rest}`
}

/** 14 fields, each terminated by LF. */
export function buildHub3Payload(cents) {
  const fields = [
    'HRVHUB30',
    'EUR',
    String(cents).padStart(15, '0'),
    '', '', '', // payer name, address, city
    RECIPIENT.name,
    RECIPIENT.address,
    RECIPIENT.city,
    RECIPIENT.iban,
    RECIPIENT.model,
    '', // reference
    '', // purpose code
    RECIPIENT.description,
  ]
  return fields.map((f) => f + '\n').join('')
}

/**
 * PDF417 byte compaction of the UTF-8 payload, as bwip-js raw codewords
 * ("^901^065..."). Latch 924 when the length is a multiple of 6, else 901;
 * each full 6-byte group becomes 5 base-900 codewords, leftover bytes map 1:1.
 */
export function hub3BarcodeText(cents) {
  const bytes = new TextEncoder().encode(buildHub3Payload(cents))
  const cws = [bytes.length % 6 === 0 ? 924 : 901]
  let i = 0
  for (; i + 6 <= bytes.length; i += 6) {
    let v = 0n
    for (let k = 0; k < 6; k++) v = v * 256n + BigInt(bytes[i + k])
    const group = []
    for (let k = 0; k < 5; k++) { group.unshift(Number(v % 900n)); v /= 900n }
    cws.push(...group)
  }
  for (; i < bytes.length; i++) cws.push(bytes[i])
  return cws.map((c) => '^' + String(c).padStart(3, '0')).join('')
}
