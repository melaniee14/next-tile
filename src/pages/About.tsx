import './About.css'
import storyPhoto from '../assets/about-story.jpg'
import missionPhoto from '../assets/about-mission.jpg'
import mason from '../assets/team-mason.jpg'
import nicolas from '../assets/team-nicolas.jpg'
import matthew from '../assets/team-matthew.jpg'
import charleston from '../assets/partner-charleston.png'
import mosaic from '../assets/mosaic.svg'
import montgomery from '../assets/partner-montgomery.png'
import ward from '../assets/partner-ward.png'
import scout from '../assets/scout.png'
import pcbway from '../assets/pcbway.png'

const team = [
  { name: 'Mason Kim', role: 'Co-founder and CEO', photo: mason, crop: '' },
  { name: 'Nicolas Bejar', role: 'Co-founder and CTO', photo: nicolas, crop: 'crop-nicolas' },
  { name: 'Matthew Stanizzi', role: 'Product Development Engineer', photo: matthew, crop: 'crop-matthew' },
]

const partners = [
  { name: 'Charleston Collegiate School', logo: charleston, className: 'logo-charleston' },
  { name: 'Mosaic', logo: mosaic, className: 'logo-mosaic' },
  { name: 'Montgomery Academy', logo: montgomery, className: 'logo-montgomery' },
  { name: 'Ward Law Office', logo: ward, className: 'logo-ward' },
  { name: 'Scout', logo: scout, className: 'logo-scout' },
]

export default function About() {
  return (
    <main className="about">
      <section className="about-story">
        <div className="about-story-photo">
          <img src={storyPhoto} alt="A student holding NextTile tiles" />
        </div>
        <div className="about-story-text">
          <h1>Our Story.</h1>
          <p>
            NextTile began as a first year engineering project at Northeastern University with a
            simple goal: make electronics easier to explore through hands-on learning. Through
            repeated prototyping, we developed current NextTiles — modular magnetic building tiles
            that let students build circuits and grow into coding. Today, we are working with
            educators to shape the next stage of the experience.
          </p>
        </div>
      </section>

      <section className="about-mission">
        <img className="about-mission-photo" src={missionPhoto} alt="The NextTile team holding a starter kit" />
        <div className="about-mission-panel">
          <div className="about-mission-text">
            <h2>Our Mission.</h2>
            <p>
              Our mission is to help students turn curiosity into confidence through hands-on
              electronics, programming and more. We make the first steps approachable, give learners
              room to experiment, and help educators spend more time teaching and creating.
            </p>
          </div>
        </div>
      </section>

      <section className="about-team">
        <h2 className="about-heading">Our Team</h2>
        <div className="about-team-grid">
          {team.map((member) => (
            <div key={member.name} className="about-member">
              <div className="about-member-photo">
                <img className={member.crop} src={member.photo} alt={member.name} />
              </div>
              <p className="about-member-name">{member.name}</p>
              <p className="about-member-role">{member.role}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="about-partners">
        <h2 className="about-heading">Community Partners</h2>
        <div className="partner-carousel">
          {/* The list is repeated so the loop has no gap; the copy is hidden from screen readers */}
          <div className="partner-track">
            {[0, 1].map((copy) =>
              partners.map((partner) => (
                <img
                  key={`${copy}-${partner.name}`}
                  className={`partner-logo ${partner.className}`}
                  src={partner.logo}
                  alt={copy === 0 ? partner.name : ''}
                  aria-hidden={copy === 1 ? 'true' : undefined}
                />
              ))
            )}
          </div>
        </div>
      </section>

      <section className="about-manufacturing">
        <h2>Manufacturing Partner</h2>
        <img className="about-pcbway" src={pcbway} alt="PCBWay" />
        <p className="about-manufacturing-cta">We’re looking for manufacturing partners and sponsors</p>
        <a className="about-manufacturing-link" href="mailto:hello@getnexttile.com">
          Partner with us → hello@getnexttile.com
        </a>
      </section>
    </main>
  )
}
