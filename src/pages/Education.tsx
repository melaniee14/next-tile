import { Link } from 'react-router-dom'
import './education.css'
import cover from '../assets/edu-cover.jpg'
import studioBlocks from '../assets/edu-studio-blocks.png'
import pilotPhoto from '../assets/edu-pilot.jpg'
import starterKit from '../assets/starter-kit.jpg'
import ledTile from '../assets/led-tile.png'
import controllerTile from '../assets/controller-tile.png'

const cards = [
  {
    title: 'Tile Info',
    info: 'Start exploring electronics with a collection of magnetic tiles designed for hands-on circuit building and coding.',
    image: starterKit,
    imageClass: 'edu-card-image-zoom',
    link: '/products',
  },
  {
    title: 'Lesson Plans',
    info: 'Bring circuits to life with light. Experiment with connections and see your ideas glow.',
    image: ledTile,
    imageClass: '',
    link: '/lesson-plans',
  },
  {
    title: 'Pilot Program',
    info: 'Take the next step into coding. Program how your connected tiles behave and bring new ideas to life.',
    image: controllerTile,
    imageClass: '',
    link: '/pilot',
  },
]

const steps = [
  {
    label: '01 / Connect',
    title: 'Start with the tiles',
    info: 'Make a physical connection and discover what happens when a circuit comes to life.',
  },
  {
    label: '02 / Code',
    title: 'Give ideas instructions',
    info: 'Explore how sequences, repetition, and timing turn light into a pattern.',
  },
  {
    label: '03 / Create',
    title: 'Try your own “what if”?',
    info: 'Change one instruction. Predict the result. Test it and explain your discovery.',
  },
]

export default function Education() {
  return (
    <main className="edu">
      <section className="edu-hero">
        <div className="edu-hero-text">
          <h1>
            Hands-on Learning.
            <br />
            Bright Ideas
          </h1>
          <p>
            Connect magnetic tiles. Explore how circuits work.
            <br />
            Build toward code, one bright idea at a time.
          </p>
        </div>
        <img className="edu-hero-image" src={cover} alt="Students snapping colorful NextTile tiles together" />
      </section>

      <section className="edu-getting-started">
        <h2 className="edu-heading">Getting Started</h2>
        <div className="edu-cards">
          {cards.map((card) => (
            <div key={card.title} className="edu-card">
              <div className="edu-card-image">
                <img className={card.imageClass} src={card.image} alt="" />
              </div>
              <div className="edu-card-text">
                <h3>{card.title}</h3>
                <p>{card.info}</p>
                <Link to={card.link}>Learn more</Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="edu-steps">
        {steps.map((step) => (
          <div key={step.label} className="edu-step">
            <p className="edu-step-label">{step.label}</p>
            <h3>{step.title}</h3>
            <p className="edu-step-info">{step.info}</p>
          </div>
        ))}
      </section>

      <section className="edu-studio">
        <div className="edu-studio-text">
          <p className="edu-studio-label">Studio block coding</p>
          <h2>Turn a pattern into instructions.</h2>
          <p>
            Our planned coding experience brings sequences, timing and repetition to the tiles. Change
            a block and explore a new result.
          </p>
          <Link to="/simulator" className="edu-button">
            NextTile Studio
          </Link>
        </div>
        <img className="edu-studio-blocks" src={studioBlocks} alt="Coding blocks in NextTile Studio" />
      </section>

      <section className="edu-pilot">
        <div className="edu-frame">
          <img className="edu-frame-pilot" src={pilotPhoto} alt="Hands holding NextTile tiles" />
        </div>
        <div className="edu-pilot-text">
          <h2>Join Our Pilot Program</h2>
          <p>
            lorem ipsum dolor sit amet consectetur adipiscing elit aut culpa et quis aliquip nam sint
            sunt dolor tempore est officia sunt omnis expedita corrupti in atque commodo quos omnis
            consequatur sunt ut soluta dolore occaecat omnis dolores excepteur aliqua et sit cillum
            laborum nisi minus occaecat minim sit sunt in
          </p>
        </div>
      </section>
    </main>
  )
}
