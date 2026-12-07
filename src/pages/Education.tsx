
import React from 'react'
import "./Education.css" 
import { Link } from 'react-router-dom'

//  add images to assets 
// import educationHero from '../assets/education-hero.png'
// import tileInfo from '../assets/tile-info.png'
// import lessonPlans from '../assets/lesson-plans.png'
// import pilotProgram from '../assets/pilot-program.png'
// hello
const gettingStartedCards = [
  {
    // image: tileInfo,
    title: 'Tile Info',
    info: 'Start exploring electronics with a collection of magnetic tiles designed for hands-on circuit building and coding.',
    link: '/products'
  },
  {
    // image: lessonPlans,
    title: 'Lesson Plans',
    info: 'Bring circuits to life with light. Experiment with connections and see your ideas glow.',
    link: '/lesson-plans'
  },
  {
    // image: pilotProgram,
    title: 'Pilot Program',
    info: 'Take the next step into coding. Program how your connected tiles behave and bring new ideas to life.',
    link: '/pilot'
  },
]

const steps = [
  {
    label: '01 / Connect',
    title: 'Start with the tiles',
    info: 'Make a physical connection and discover what happens when a circuit comes to life.'
  },
  {
    label: '02 / Code',
    title: 'Give your ideas instructions',
    info: 'Make a physical connection and discover what happens when a circuit comes to life.'
  },
  {
    label: '03 / Create',
    title: 'Try your own "what if?"',
    info: 'Change one instruction. Predict the result. Test it and explain your discovery.'
  },
]

export default function Education() {
  return (
    <>
      <div className="education-hero">
        <div className="education-hero-text">
          <h1>Hands-on Learning. <br /> Bright Ideas</h1>
          <p>
            Connect magnetic tiles. Explore how circuits work.
            Build toward code, one bright idea at a time.
          </p>
        </div>
        {/* TODO: swap placeholder for <img className="education-hero-image" src={educationHero} alt="" /> */}
        <div className="education-hero-image placeholder" />
      </div>

      <div className="getting-started">
        <h2 className="education-heading">Getting Started</h2>
        <div className="getting-started-cards">
          {gettingStartedCards.map((card) => (
            <div key={card.title} className="education-card">
              {/* TODO: swap placeholder for <img src={card.image} alt={card.title} /> */}
              <div className="education-card-image placeholder" />
              <div className="education-card-text">
                <h3>{card.title}</h3>
                <p>{card.info}</p>
                <Link to={card.link}>Learn more</Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="steps">
        {steps.map((step) => (
          <div key={step.label} className="step">
            <span className="step-label">{step.label}</span>
            <h3>{step.title}</h3>
            <p>{step.info}</p>
          </div>
        ))}
      </div>

      <div className="studio">
        <div className="studio-text">
          <span className="studio-label">Studio block coding • Coming soon</span>
          <h2>Turn a pattern into instructions.</h2>
          <p>
            Our planned coding experience brings sequences, timing and repetition
            to the tiles. Change a block and explore a new result.
          </p>
          <Link to="/studio" className="green-button">NextTile Studio</Link>
        </div>
        <div className="studio-image placeholder" />
      </div>

      <div className="education-pilot">
        <div className="education-pilot-image placeholder" />
        <div className="education-pilot-text">
          <h2>Join Our Pilot Program</h2>
          <p>
            Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod
            tempor incididunt ut labore et dolore magna aliqua.
          </p>
          <Link to="/pilot" className="green-button">Request Pilot</Link>
        </div>
      </div>
    </>
  )
}
