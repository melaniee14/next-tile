import './community.css'
import heroImage from '../assets/community/community-hero.jpg'
import classroomImage from '../assets/community/community-classroom.jpg'

export default function Community() {
  return (
    <main className="community">
      <section className="community-hero">
        <img className="community-hero-image" src={heroImage} alt="" />
        <div className="community-hero-overlay" />
        <h1 className="community-hero-title">
          Built with educators.
          <br />
          Designed for learners.
        </h1>
      </section>

      <section className="community-story">
        <img
          className="community-story-image"
          src={classroomImage}
          alt="An educator watching a child place NextTile tiles on a wall"
        />
        <div className="community-story-text">
          <p className="community-story-body">
            NextTile is being developed in collaboration with educators, schools, and STEM
            communities. Through ongoing conversations, classroom insights, and pilot programs,
            we’re building a learning experience shaped by the people who will use it.
          </p>
          <p className="community-story-soon">Educator stories and pilot experiences coming soon.</p>
        </div>
      </section>
    </main>
  )
}
