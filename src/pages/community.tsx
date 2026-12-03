import './community.css'
import heroImage from '../assets/community/hero.jpg'
import tilesImage from '../assets/community/post-tiles.jpg'
import wallImage from '../assets/community/post-wall.jpg'

const placeholderBody =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum'

type Post = {
  title: string
  date: string
  body: string
  image: string
  imageAlt: string
}

const posts: Post[] = [
  { title: 'Title of post / picture', date: 'Date', body: placeholderBody, image: tilesImage, imageAlt: 'Hands holding a stack of NextTile tiles at a workbench' },
  { title: 'Title of post / picture', date: 'Date', body: placeholderBody, image: wallImage, imageAlt: 'A child placing NextTile tiles on a wall' },
  { title: 'Title of post / picture', date: 'Date', body: placeholderBody, image: tilesImage, imageAlt: 'Hands holding a stack of NextTile tiles at a workbench' },
  { title: 'Title of post / picture', date: 'Date', body: placeholderBody, image: wallImage, imageAlt: 'A child placing NextTile tiles on a wall' },
  { title: 'Title of post / picture', date: 'Date', body: placeholderBody, image: tilesImage, imageAlt: 'Hands holding a stack of NextTile tiles at a workbench' },
]

export default function Community() {
  return (
    <main className="community">
      <section className="community-hero">
        <img className="community-hero-image" src={heroImage} alt="" />
        <h1 className="community-hero-title">Community Use</h1>
      </section>

      <div className="community-posts">
        {posts.map((post, i) => (
          <article
            key={i}
            className={i % 2 === 0 ? 'community-post' : 'community-post image-right'}
          >
            <img className="community-post-image" src={post.image} alt={post.imageAlt} />
            <div className="community-post-text">
              <h2>{post.title}</h2>
              <p className="community-post-date">{post.date}</p>
              <p className="community-post-body">{post.body}</p>
            </div>
          </article>
        ))}
      </div>
    </main>
  )
}
