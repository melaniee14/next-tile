import { Link } from 'react-router-dom'
import "./Home.css"
import hero from '../assets/hero.png'
import tile from '../assets/tile.png'
import animation from '../assets/animation-h264.mp4'
import starterKit from '../assets/starter-kit.svg'
import ledTile from '../assets/led-tile.svg'
import controllerTile from '../assets/controller-tile.svg'

// hello
const homeColumns = [
  {
    title: 'Learn By Building',
    info: 'Explore Electronics, engineering and programming through hands on experimentation'
  },
  {
    title: 'Simple To Teach',
    info: 'Spend more time teaching and building with less time for trouble shooting'
  },
  {
    title: 'Room To Grow',
    info: 'Start with basic circuits and build toward coding and more complex creations'
  },
]

const tileCards = [
  {
    image: starterKit,
    title: 'Starter Kit',
    info: 'Start exploring electronics with a collection of magnetic tiles designed for hands-on circuit building and coding.'
  },
  {
    image: ledTile,
    title: 'LED Tile',
    info: 'Bring circuits to life with light. Experiment with connections and see your ideas glow.'
  },
  {
    image: controllerTile,
    title: 'Controller Tile',
    info: 'Take the next step into coding. Program how your connected tiles behave and bring new ideas to life.'
  },
]

const placeholder = ['lorem ipsum dolor sit amet consectetur adipiscing elit aut culpa et quis aliquip nam sint sunt dolor tempore est officia sunt omnis expedita corrupti in atque commodo quos omnis consequatur sunt ut soluta dolore occaecat omnis dolores excepteur aliqua et sit cillum laborum nisi minus occaecat minim sit sunt in']

const classroomPhotos = [1, 2, 3]

export default function Home() {
  return (
    <>
      <div className="hero">
        <img className="hero-image" src={hero} alt="" />
        <div className="hero-content">
          <h1>Building tomorrow’s innovators, one tile at a time.</h1>
          <Link to="/products" className="green-button hero-button">Learn More</Link>
        </div>
      </div>

      <div className="columns">
        {homeColumns.map((column) => (
          <div key={column.title} className="home-column">
            <h2>{column.title}</h2>
            <p>{column.info}</p>
          </div>
        ))}
      </div>

      <div className="green-background">
        <div className="tile-and-text">
          <div className="tile-image">
            <img src={tile} alt="NextTile LED tile" />
          </div>
          <div className="green-background-text">
            <h2>Small Tiles. <br /> Big Possibilities.</h2>
            <p>
              Modular Magnetic tiles that bring electronics to life. Snap them together,
              build circuits, and explore coding as your ideas grow.
            </p>
            <Link to="/products" className="green-button-outline">Explore Tiles</Link>
          </div>
        </div>
      </div>

      <div className="tile-explanation">
        <h2>How the Tiles Work</h2>
        <p>{placeholder}</p>
      </div>

      <video className="video" src={animation} autoPlay muted loop playsInline />

      <div className="all-products">
        {tileCards.map((tile) => (
          <div key={tile.title} className="home-card">
            <img src={tile.image} alt={tile.title} />
            <div className="home-card-text">
              <h3>{tile.title}</h3>
              <p>{tile.info}</p>
              <Link to="/products">Learn more</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="classroom">
        <h2 className="home-heading">In the Classroom</h2>
        <div className="classroom-gallery">
          {classroomPhotos.map((photo) => (
            <div key={photo} className="classroom-photo" />
          ))}
        </div>
      </div>

      <div className="final-cta">
        <h2 className="home-heading">Try it for your classroom!</h2>
        <Link to="/pilot" className="green-button">Request Pilot</Link>
      </div>
    </>
  )
}
