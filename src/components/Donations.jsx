import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  RECIPIENT, IBAN_DISPLAY, DONATION_URL, CONTACT_EMAIL, BWIP_OPTIONS,
  buildHub3Payload, hub3BarcodeText, parseAmountToCents, formatCents,
} from '../lib/hub3'
import { STRIPE_DONATION_URL, KEKS_PAY_DONATION_URL } from '../config/donations'

const PRESETS = [10, 25, 50, 100, 250, 500]
const isHttps = (u) => /^https:\/\/\S+$/.test(u || '')

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

const fade = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.6 },
}

const card = {
  background: '#fff',
  borderRadius: 12,
  border: '1px solid var(--gray-200)',
  boxShadow: '0 8px 32px rgba(10,15,30,0.08)',
  padding: 28,
}

const smallBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  minHeight: 44, padding: '10px 18px', borderRadius: 4, fontSize: 14, fontWeight: 600,
  background: 'var(--gray-100)', color: 'var(--gray-800)', border: '1px solid var(--gray-200)',
  transition: 'all 0.2s',
}

export default function Donations() {
  const [preset, setPreset] = useState(25) // number or 'custom'
  const [customText, setCustomText] = useState('')
  const [feedback, setFeedback] = useState('')
  const canvasRef = useRef(null)
  const feedbackTimer = useRef(null)

  useEffect(() => { document.title = 'Podrži klub | Triatlon klub Poreč' }, [])
  useEffect(() => () => clearTimeout(feedbackTimer.current), [])

  const isCustom = preset === 'custom'
  const cents = isCustom ? parseAmountToCents(customText) : preset * 100
  const customInvalid = isCustom && cents === null
  const amountLabel = cents !== null ? `${formatCents(cents)} €` : ''
  const payload = useMemo(() => (cents !== null ? buildHub3Payload(cents) : null), [cents])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !payload) return
    let cancelled = false
    import('bwip-js').then(({ default: bwipjs }) => {
      if (cancelled) return
      try {
        bwipjs.toCanvas(canvas, { ...BWIP_OPTIONS, text: hub3BarcodeText(cents), scale: 3 })
      } catch (e) {
        console.error('PDF417 generation failed', e)
      }
    })
    return () => { cancelled = true }
  }, [payload, cents])

  const flash = (msg) => {
    setFeedback(msg)
    clearTimeout(feedbackTimer.current)
    feedbackTimer.current = setTimeout(() => setFeedback(''), 2200)
  }

  const doCopy = async (text, ok = 'Kopirano!') => {
    flash((await copyText(text)) ? ok : 'Kopiranje nije uspjelo')
  }

  const download = async () => {
    if (!payload) return
    const { default: bwipjs } = await import('bwip-js')
    const c = document.createElement('canvas')
    bwipjs.toCanvas(c, { ...BWIP_OPTIONS, text: hub3BarcodeText(cents), scale: 6, paddingwidth: 24, paddingheight: 24 })
    c.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `tkporec-donacija-${formatCents(cents).replace(',', '-')}-EUR.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, 'image/png')
  }

  const paymentText = () => [
    `Primatelj: ${RECIPIENT.name}`,
    `Adresa: ${RECIPIENT.address}, ${RECIPIENT.city}`,
    `IBAN: ${RECIPIENT.iban}`,
    `Model: ${RECIPIENT.model}`,
    cents !== null ? `Iznos: ${amountLabel}` : null,
    `Opis plaćanja: ${RECIPIENT.description}`,
  ].filter(Boolean).join('\n')

  const shareText = 'Podrži Triatlon klub Poreč donacijom: '
  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText + DONATION_URL)}`
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(DONATION_URL)}`

  const amountBtn = (active) => ({
    minHeight: 48, padding: '10px 8px', borderRadius: 6, fontSize: 16, fontWeight: 700,
    background: active ? 'var(--blue)' : '#fff',
    color: active ? '#fff' : 'var(--gray-800)',
    border: `2px solid ${active ? 'var(--blue)' : 'var(--gray-200)'}`,
    transition: 'all 0.2s',
  })

  const bankRows = [
    ['Primatelj', RECIPIENT.name],
    ['Adresa', `${RECIPIENT.address}, ${RECIPIENT.city}`],
    ['OIB', RECIPIENT.oib],
    ['IBAN', IBAN_DISPLAY],
    ['Model', RECIPIENT.model],
    ['Opis plaćanja', RECIPIENT.description],
  ]

  const hasOnline = isHttps(STRIPE_DONATION_URL) || isHttps(KEKS_PAY_DONATION_URL)

  return (
    <main>
      <section className="section" style={{ background: 'var(--gray-50)', paddingTop: 140 }}>
        <div className="container">
          <motion.div {...fade} style={{ maxWidth: 760, marginBottom: 48 }}>
            <div className="label">Donacije</div>
            <h1 className="heading-lg" style={{ color: 'var(--dark)', marginBottom: 24 }}>Podrži Triatlon klub Poreč</h1>
            <p style={{ fontSize: 17, color: 'var(--gray-600)', marginBottom: 16 }}>
              Od zajedničkih treninga do nastupa na državnim i svjetskim prvenstvima, iza svakog rezultata stoje sati rada, osobnog odricanja i značajni financijski troškovi.
            </p>
            <p style={{ fontSize: 17, color: 'var(--gray-600)', marginBottom: 16 }}>
              Vašom donacijom pomažete nam u nabavi sportske opreme, sufinanciranju odlazaka na natjecanja i organizaciji 3Poreč Triatlona, utrke kojom želimo približiti triatlon našim sugrađanima.
            </p>
            <p style={{ fontSize: 17, color: 'var(--dark)', fontWeight: 700 }}>Hvala vam što podržavate naš klub!</p>
          </motion.div>

          <div className="donate-grid">
            {/* Amount + barcode */}
            <motion.div {...fade} style={card}>
              <h2 className="heading-md" style={{ color: 'var(--dark)', marginBottom: 16 }}>Odaberite iznos</h2>
              <div className="donate-amounts" role="group" aria-label="Iznos donacije">
                {PRESETS.map((v) => (
                  <button key={v} type="button" aria-pressed={preset === v}
                    onClick={() => setPreset(v)} style={amountBtn(preset === v)}>
                    {v} €
                  </button>
                ))}
                <button type="button" aria-pressed={isCustom}
                  onClick={() => setPreset('custom')} style={amountBtn(isCustom)}>
                  Drugi iznos
                </button>
              </div>

              {isCustom && (
                <div style={{ marginTop: 16 }}>
                  <label htmlFor="custom-amount" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
                    Unesite iznos u eurima
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="custom-amount" type="text" inputMode="decimal" autoComplete="off"
                      autoFocus
                      value={customText} onChange={(e) => setCustomText(e.target.value)}
                      placeholder="npr. 12,50"
                      aria-invalid={customInvalid && customText !== ''}
                      aria-describedby="custom-amount-msg"
                      style={{
                        width: '100%', minHeight: 48, padding: '10px 40px 10px 14px', fontSize: 16,
                        borderRadius: 6, fontFamily: 'inherit',
                        border: `2px solid ${customInvalid && customText !== '' ? '#dc2626' : 'var(--gray-200)'}`,
                      }}
                    />
                    <span style={{ position: 'absolute', right: 14, top: 12, fontWeight: 700, color: 'var(--gray-600)' }}>€</span>
                  </div>
                  <div id="custom-amount-msg" role="status" style={{ fontSize: 13, marginTop: 6, color: customInvalid && customText !== '' ? '#dc2626' : 'var(--gray-600)' }}>
                    {customInvalid
                      ? (customText === ''
                        ? 'Unesite iznos veći od 0 (najviše dvije decimale).'
                        : 'Neispravan iznos. Unesite pozitivan iznos u eurima s najviše dvije decimale, npr. 12,50.')
                      : 'Možete koristiti zarez ili točku kao decimalni znak.'}
                  </div>
                </div>
              )}

              <div style={{ marginTop: 24, textAlign: 'center' }}>
                {cents !== null ? (
                  <>
                    <div style={{ fontSize: 14, color: 'var(--gray-600)', marginBottom: 8 }}>
                      Barkod za uplatu: <strong style={{ color: 'var(--dark)' }}>{amountLabel}</strong>
                    </div>
                    <div className="donate-code" style={{ background: '#fff', border: '1px solid var(--gray-200)', borderRadius: 8, padding: 8 }}>
                      <canvas
                        ref={canvasRef}
                        role="img"
                        aria-label={`HUB3 PDF417 barkod za uplatu donacije u iznosu ${amountLabel} na IBAN ${IBAN_DISPLAY}`}
                        style={{ display: 'block', width: '100%', maxWidth: 560, height: 'auto', margin: '0 auto', background: '#fff' }}
                      />
                    </div>
                  </>
                ) : (
                  <div style={{ padding: '32px 16px', border: '2px dashed var(--gray-200)', borderRadius: 8, color: 'var(--gray-600)', fontSize: 14 }}>
                    Barkod će se prikazati nakon unosa ispravnog iznosa.
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
                <button type="button" className="btn btn-blue" onClick={download} disabled={cents === null}
                  style={{ minHeight: 44, opacity: cents === null ? 0.5 : 1, cursor: cents === null ? 'not-allowed' : 'pointer' }}>
                  Preuzmi barkod
                </button>
                <button type="button" style={smallBtn} onClick={() => doCopy(RECIPIENT.iban)}>Kopiraj IBAN</button>
                <button type="button" style={smallBtn} onClick={() => doCopy(paymentText())}>Kopiraj podatke za uplatu</button>
              </div>
              <div role="status" aria-live="polite" style={{ minHeight: 24, marginTop: 8, fontSize: 14, fontWeight: 600, color: 'var(--blue)' }}>
                {feedback}
              </div>

              <div style={{ marginTop: 16, background: 'var(--gray-50)', borderRadius: 8, padding: '16px 18px', fontSize: 14, color: 'var(--gray-600)' }}>
                <div style={{ fontWeight: 700, color: 'var(--dark)', marginBottom: 8 }}>Kako uplatiti barkodom</div>
                <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <li>Otvorite aplikaciju mobilnog bankarstva i odaberite <em>Plaćanje</em>, zatim <em>Skeniraj barkod</em> (ili <em>Uplatnica</em>).</li>
                  <li>Skenirajte barkod izravno s ovog zaslona (npr. s računala).</li>
                  <li>Ako ovu stranicu gledate na mobitelu, preuzmite barkod gumbom „Preuzmi barkod” pa u aplikaciji banke odaberite učitavanje slike iz galerije.</li>
                  <li>Provjerite primatelja, IBAN i iznos te potvrdite plaćanje u aplikaciji svoje banke.</li>
                </ol>
                <p style={{ marginTop: 10, fontSize: 13 }}>
                  Napomena: ova web stranica ne vidi niti potvrđuje uplate. Plaćanje se izvršava isključivo u vašoj banci.
                </p>
              </div>
            </motion.div>

            {/* Bank card */}
            <motion.div {...fade} style={{ ...card, alignSelf: 'start' }}>
              <h2 className="heading-md" style={{ color: 'var(--dark)', marginBottom: 16 }}>Podaci za uplatu</h2>
              <dl style={{ display: 'flex', flexDirection: 'column' }}>
                {bankRows.map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2px 16px', padding: '12px 0', borderBottom: '1px solid var(--gray-100)' }}>
                    <dt style={{ fontSize: 13, fontWeight: 700, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{k}</dt>
                    <dd style={{ fontSize: 16, fontWeight: 600, color: 'var(--dark)', overflowWrap: 'anywhere' }}>{v}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" style={{ ...smallBtn, marginTop: 16 }} onClick={() => doCopy(RECIPIENT.iban)}>
                Kopiraj IBAN
              </button>
            </motion.div>
          </div>

          {hasOnline && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 32 }}>
              {isHttps(STRIPE_DONATION_URL) && (
                <a href={STRIPE_DONATION_URL} target="_blank" rel="noopener noreferrer" className="btn btn-blue">Doniraj karticom (Stripe)</a>
              )}
              {isHttps(KEKS_PAY_DONATION_URL) && (
                <a href={KEKS_PAY_DONATION_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Doniraj putem KEKS Pay</a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Corporate */}
      <section className="section-sm" style={{ background: 'var(--dark)' }}>
        <div className="container">
          <motion.div {...fade} style={{ maxWidth: 760 }}>
            <h2 className="heading-lg" style={{ color: '#fff', marginBottom: 16 }}>Želite nas podržati kao tvrtka?</h2>
            <p style={{ fontSize: 17, color: 'rgba(255,255,255,0.7)', marginBottom: 24 }}>
              Za novčane i materijalne donacije te mogućnosti sponzorske suradnje slobodno nam se obratite. Za potrebe vašeg računovodstva osigurat ćemo potrebnu dokumentaciju.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
              <a href="mailto:tkporec@gmail.com?subject=Donacija%20%2F%20sponzorstvo%20TK%20Pore%C4%8D" className="btn btn-primary" style={{ minHeight: 44 }}>
                Kontaktirajte nas
              </a>
              <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: 'var(--accent)', fontWeight: 600, overflowWrap: 'anywhere' }}>{CONTACT_EMAIL}</a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sharing */}
      <section className="section-sm" style={{ background: '#fff' }}>
        <div className="container">
          <motion.div {...fade}>
            <h2 className="heading-md" style={{ color: 'var(--dark)', marginBottom: 16 }}>Podijelite s prijateljima</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <a href={waUrl} target="_blank" rel="noopener noreferrer" style={smallBtn}>Podijeli putem WhatsAppa</a>
              <a href={fbUrl} target="_blank" rel="noopener noreferrer" style={smallBtn}>Podijeli putem Facebooka</a>
              <button type="button" style={smallBtn} onClick={() => doCopy(DONATION_URL, 'Poveznica kopirana!')}>Kopiraj poveznicu</button>
            </div>
          </motion.div>
        </div>
      </section>

      <style>{`
        .donate-grid { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 28px; align-items: start; }
        .donate-amounts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        @media (max-width: 900px) { .donate-grid { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 520px) {
          .donate-amounts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .donate-grid > div { padding: 16px !important; }
          .donate-code { padding: 0 !important; }
        }
      `}</style>
    </main>
  )
}
