import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import type { FormEvent } from 'react'
import './pilot.css'
import tilesPhoto from '../assets/pilot-prototype-tiles.jpg'
import previewsImage from '../assets/edu-studio-blocks.png'
import supportPhoto from '../assets/pilot-support.png'
import heroPhoto from '../assets/pilot-hero.jpg'

const ZOHO_URL = 'https://crm.zoho.com/crm/WebToLeadForm'
const ZOHO_FIELDS = {
  xnQsjsdp: 'fdbbc3d60f0e7a85a0a5c93e53ed5b2f82da0a7fe84094150dc42ff04eacaede',
  zc_gad: '',
  xmIwtLD: '40670f7a3071d05729e1e78a5f385114f9006939e55f0ac8ba2d7aee0df5b71ee69741f792800bdf4f6a230f8dd4167d',
  actionType: 'TGVhZHM=',
  returnURL: 'null',
  'Lead Source': 'Pilot Request',
}

type IncludedItem = {
  title: string
  body: string
  image?: string
  imageAlt: string
  contain?: boolean
}

const included: IncludedItem[] = [
  {
    title: 'Prototype Tiles',
    body: 'LED and controller tiles with connection accessories for exploring circuits, light, and color',
    image: tilesPhoto,
    imageAlt: 'NextTile prototype controller tile lit up on a stack of tiles',
  },
  {
    title: 'Digital Previews',
    body: 'Explore our simulator and coding studio as they develop, and share feedback on new features',
    image: previewsImage,
    imageAlt: 'Coding blocks in NextTile Studio',
    contain: true,
  },
  {
    title: 'Support & Collaboration',
    body: 'Get help with setup and troubleshooting, and share your experience directly with our team',
    image: supportPhoto,
    imageAlt: 'Student working on a NextTile activity',
  },
]

const faqs = [
  { question: 'Who is the pilot program for?', answer: 'Answer coming soon.' },
  { question: 'What happens after I submit a request?', answer: 'Answer coming soon.' },
]

function ImageIcon() {
  return (
    <svg className="pilot-image-icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
      <path d="M21 15l-5-5L5 21" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function Chevron() {
  return (
    <svg className="pilot-faq-chevron" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4l13 8-13 8z" fill="currentColor" />
    </svg>
  )
}

export default function Pilot() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const location = useLocation()

  // "Request Pilot" links elsewhere point to /pilot#contact; router navigation doesn't scroll to hashes on its own
  useEffect(() => {
    if (location.hash !== '#contact') return
    const frame = requestAnimationFrame(() => {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.hash, location.key])

  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (data.get('aG9uZXlwb3Q')) return

    const body = new URLSearchParams(ZOHO_FIELDS)
    body.append('Last Name', String(data.get('name') ?? ''))
    body.append('Email', String(data.get('email') ?? ''))
    body.append('Company', String(data.get('school') ?? ''))
    body.append('Description', String(data.get('message') ?? ''))
    body.append('aG9uZXlwb3Q', '')

    setStatus('sending')
    try {
      await fetch(ZOHO_URL, { method: 'POST', mode: 'no-cors', body })
      form.reset()
      setStatus('sent')
    } catch {
      setStatus('error')
    }
  }

  function scrollToForm() {
    document.getElementById('pilot-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="pilot">
      <section className="pilot-hero">
        <img
          className="pilot-hero-image"
          src={heroPhoto}
          alt="Laptop running the NextTile coding studio beside NextTile kits"
        />
        <div className="pilot-hero-text">
          <h1>Our Pilot Program</h1>
          <p>
            We&rsquo;re partnering with educators to explore hands-on learning with NextTile for
            grades 4-8. Try our prototypes, share classroom feedback, and help shape the tiles, tools,
            and learning experiences we build next.
          </p>
          <button type="button" className="pilot-button" onClick={scrollToForm}>
            Contact Us
          </button>
        </div>
      </section>

      <section className="pilot-included">
        <h2>What&rsquo;s Included</h2>
        <div className="pilot-included-grid">
          {included.map((item) => (
            <article key={item.title} className="pilot-card">
              <div className="pilot-card-image">
                {item.image ? (
                  <img className={item.contain ? 'pilot-card-image-contain' : undefined} src={item.image} alt={item.imageAlt} />
                ) : (
                  <ImageIcon />
                )}
              </div>
              <div className="pilot-card-body">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="pilot-contact">
        <h2>Contact Us</h2>
        <div className="pilot-contact-band">
          <form id="pilot-form" className="pilot-form" onSubmit={handleSubmit}>
            <input type="text" name="name" placeholder="Name" aria-label="Name" required />
            <input type="email" name="email" placeholder="Email" aria-label="Email" required />
            <input type="text" name="school" placeholder="School" aria-label="School" required />
            <textarea name="message" placeholder="Message (Optional)" aria-label="Message" rows={4} />
            <input type="text" name="aG9uZXlwb3Q" tabIndex={-1} autoComplete="off" aria-hidden="true" hidden />
            <button type="submit" className="pilot-submit" disabled={status === 'sending'}>
              {status === 'sending' ? 'Sending…' : 'Submit'}
            </button>
            <p className="pilot-form-status" role="status">
              {status === 'sent' && 'Thanks! We’ll be in touch soon.'}
              {status === 'error' && 'Something went wrong, please email hello@getnexttile.com'}
            </p>
          </form>
        </div>
      </section>

      <section className="pilot-faq">
        <h2>Frequently Asked Questions</h2>
        <div className="pilot-faq-list">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index
            return (
              <div key={faq.question} className={`pilot-faq-item${isOpen ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="pilot-faq-question"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                >
                  <span>{faq.question}</span>
                  <Chevron />
                </button>
                {isOpen && <p className="pilot-faq-answer">{faq.answer}</p>}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
