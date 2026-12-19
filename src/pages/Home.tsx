import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import "./Home.css"
import hero from '../assets/hero.jpg'
import tile from '../assets/small-tiles.jpg'
import animation from '../assets/home-animation.mp4'
import starterKit from '../assets/starter-kit.jpg'
import ledTile from '../assets/led-tile.png'
import controllerTile from '../assets/controller-tile.png'
import outlineA from '../assets/tile-outline-a.svg'
import outlineB from '../assets/tile-outline-b.svg'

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
    // The hi-fi crops this photo tighter than a plain cover fit
    imageClass: 'home-card-image-zoom',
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

// Positions of the outline tiles in one group (Figma "Frame 88"/"Frame 89")
const outlineTiles = [
  { src: outlineA, left: 0, top: 0 },
  { src: outlineB, left: 208, top: 98 },
  { src: outlineA, left: 421, top: 193 },
  { src: outlineB, left: 629, top: 291 },
  { src: outlineA, left: 12.7, top: 199.5, tilted: true },
  { src: outlineB, left: 220.2, top: 298.5, tilted: true },
  { src: outlineA, left: 432.8, top: 394.5, tilted: true },
  { src: outlineB, left: 640.3, top: 493.5, tilted: true },
]

function TileOutlines({ className }: { className: string }) {
  return (
    <div className={`tile-outlines ${className}`} aria-hidden="true">
      {outlineTiles.map((t, i) => (
        <img
          key={i}
          src={t.src}
          alt=""
          style={{ left: t.left, top: t.top, transform: t.tilted ? 'rotate(0.28deg)' : undefined }}
        />
      ))}
    </div>
  )
}

export default function Home() {
  const videoRef = useRef<HTMLVideoElement>(null)

  // Play the video only while at least half of it is on screen
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const observer = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? video.play() : video.pause()),
      { threshold: 0.5 }
    )
    observer.observe(video)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div className="hero">
        <img className="hero-image" src={hero} alt="" />
        <div className="hero-overlay" />
        <div className="hero-content">
          <h1>Building tomorrow’s innovators, one tile at a time.</h1>
          <Link to="/products" className="green-button hero-button">Learn More</Link>
        </div>
      </div>

  

      <div className="green-background">
        <div className="tile-and-text">
          <div className="tile-image">
            <img src={tile} alt="NextTile controller tile with its screen saying Hello!" />
          </div>
          <div className="green-background-text">
            <h2>Small Tiles. <br /> Big Possibilities.</h2>
            <p>
              Modular Magnetic tiles that bring electronics to life. Snap them together,
              build circuits, and explore coding as your ideas grow.
            </p>
            <Link to="/products" className="button-outline-only">Explore Tiles</Link>
          </div>
        </div>
      </div>

      <div className="info-band">
        <TileOutlines className="tile-outlines-left" />
        <TileOutlines className="tile-outlines-right" />
        <div className="columns">
          {homeColumns.map((column) => (
            <div key={column.title} className="home-column">
              <h2>{column.title}</h2>
              <p>{column.info}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="tile-explanation">
        <h2>How the Tiles Work</h2>
        <p>
          Watch this short animation to see how NextTile’s magnetic connections work. Snap an
          LED tile to a controller tile to build your first circuit, then use simple coding
          blocks to change colors and create blinking patterns.
        </p>
      </div>

      <video ref={videoRef} className="video" src={animation} muted loop playsInline />

      <div className="all-products">
        {tileCards.map((tile) => (
          <div key={tile.title} className="home-card">
            <div className="home-card-image">
              <img className={tile.imageClass} src={tile.image} alt={tile.title} />
            </div>
            <div className="home-card-text">
              <h3>{tile.title}</h3>
              <p>{tile.info}</p>
              <Link to="/products">Learn more</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="final-cta">
        <h2 className="home-heading">Try it for your classroom!</h2>
        <Link to="/pilot#contact" className="green-button">Request Pilot</Link>
        <br />
      </div>
    </>
  )
}
