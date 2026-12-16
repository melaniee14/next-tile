import { Link } from 'react-router-dom'
import './lessonExample.css'
import backArrow from '../assets/back-arrow.svg'

const chips = ['Grades 4-5', '20-25 min', 'Work in pairs']

const materials = ['1 controller tile + 1 LED tile', 'A device for the planned Studio activity']

const steps = [
  {
    title: 'Connect and light it up',
    body: [
      "Snap the LED tile to the controller. With your teacher's help, turn it on and get ready in Studio.",
      'First try: Start → LED red → wait 1 second → LED off.',
    ],
  },
  {
    title: 'Build your color pattern',
    body: ['Add blue and an off step after each color. Put the pattern inside a repeat block. Predict the result, then run it.'],
  },
  {
    title: 'Change one thing',
    body: ['Swap blue for green, or change a wait to 2 seconds. Predict, test, and explain what changed.'],
  },
]

const sequence = [
  { label: 'Set LED to RED', kind: 'red' },
  { label: 'Wait 1 second', kind: 'wait' },
  { label: 'Turn LED OFF', kind: 'off' },
  { label: 'Wait 1 second', kind: 'wait' },
  { label: 'Set LED to BLUE', kind: 'blue' },
  { label: 'Wait 1 second', kind: 'wait' },
  { label: 'Turn LED OFF', kind: 'off' },
  { label: 'Wait 1 second', kind: 'wait' },
]

const prompts = [
  { title: 'Talk to your partner', text: 'Why do we need a wait after turning the LED off?' },
  { title: 'Make it yours', text: 'Design a light signal with two colors and a dark pause' },
]

export default function LessonExample() {
  return (
    <main className="lesson-example">
      <section className="lesson-hero">
        <Link to="/lesson-plans" className="lesson-back">
          <img src={backArrow} alt="" />
          Back
        </Link>
        <div className="lesson-hero-text">
          <h1>Light Up a Color Pattern</h1>
          <p>How can a few instructions turn one light into a repeating pattern?</p>
          <ul className="lesson-chips">
            {chips.map((chip) => (
              <li key={chip}>{chip}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="lesson-content">
        <div className="lesson-main">
          <section className="lesson-materials">
            <h2>What You’ll Need Per Pair</h2>
            {materials.map((item) => (
              <p key={item}>{item}</p>
            ))}
          </section>

          <ol className="lesson-steps">
            {steps.map((step, i) => (
              <li key={step.title} className="lesson-step">
                <span className="lesson-step-number">{i + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <div className="lesson-step-body">
                    {step.body.map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <aside className="lesson-sequence">
          <h2>Example Sequence</h2>
          <div className="sequence-blocks">
            <div className="sequence-block sequence-start">When start is clicked</div>
            <div className="sequence-repeat">
              <div className="sequence-repeat-label">Repeat three times</div>
              {sequence.map((block, i) => (
                <div key={i} className={`sequence-block sequence-${block.kind}`}>
                  {block.label}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <section className="lesson-prompts">
        {prompts.map((prompt) => (
          <div key={prompt.title} className="lesson-prompt">
            <h2>{prompt.title}</h2>
            <p>{prompt.text}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
