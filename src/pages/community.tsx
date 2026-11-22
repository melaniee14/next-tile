import './community.css'

const prongSides = ['top', 'right', 'bottom', 'left']

const posts = Array.from({ length: 6 }, (_, i) => i)

export default function Community() {
  return (
    <section className="community">
      <div className="community-hero">
        <h1>NextTile Community Use</h1>
        <div className="community-hero-tile">
          {prongSides.map((side) => (
            <div key={side} className={`community-prongs ${side}`}>
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      </div>

      <div className="community-grid">
        {posts.map((post) => (
          <div key={post} className="community-card" />
        ))}
      </div>
    </section>
  )
}
