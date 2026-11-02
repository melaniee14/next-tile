import type { FormEvent } from 'react'
import './pilot.css'

const placeholderText =
  'lorem ipsum dolor sit amet consectetur adipiscing elit aut culpa et quis aliquip nam sint sunt dolor tempore est officia sunt omnis expedita corrupti in atque commodo quos omnis consequatur sunt ut soluta dolore occaecat omnis dolores excepteur aliqua et sit cillum laborum nisi minus occaecat minim sit sunt in'

const included = ['Item 1', 'Item 2', 'Item 3']

function Pegs({ side }: { side: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <div className={`pilot-pegs pilot-pegs-${side}`}>
      <span />
      <span />
      <span />
    </div>
  )
}

export default function Pilot() {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // send the form data somewhere
  }

  return (
    <div className="pilot">
      <section className="pilot-hero">
        <div className="pilot-tile">
          <Pegs side="top" />
          <Pegs side="right" />
          <Pegs side="bottom" />
          <Pegs side="left" />
        </div>
        <div className="pilot-hero-text">
          <h1>Our Pilot Program</h1>
          <p>{placeholderText}</p>
        </div>
      </section>

      <section className="pilot-included">
        <h2>What&rsquo;s Included</h2>
        <p>{placeholderText}</p>
        <div className="pilot-included-grid">
          {included.map((item) => (
            <div key={item} className="pilot-included-card" />
          ))}
        </div>
      </section>

      <section className="pilot-contact">
        <h2>Contact Us</h2>
        <div className="pilot-contact-band">
          <form className="pilot-form" onSubmit={handleSubmit}>
            <input type="text" name="name" placeholder="Name" aria-label="Name" required />
            <input type="email" name="email" placeholder="Email" aria-label="Email" required />
            <input type="text" name="school" placeholder="School" aria-label="School" required />
            <textarea name="message" placeholder="Message (Optional)" aria-label="Message" rows={4} />
            <button type="submit">Submit</button>
          </form>
        </div>
      </section>

      <section className="pilot-faq">
        <h2>Frequently Asked Questions</h2>
      </section>
    </div>
  )
}
