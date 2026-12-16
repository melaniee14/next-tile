import { Link } from 'react-router-dom'
import './lessonLibrary.css'
import colorPatternPhoto from '../assets/lesson-color-pattern.jpg'

type Lesson = {
  title: string
  tags: string[]
  description: string
  image: string
  imageAlt: string
  to: string
}

const lessons: Lesson[] = [
  {
    title: 'Light Up a Color Pattern',
    tags: ['Grades 4-5', '20-25 min', 'Pairs'],
    description:
      'Snap an LED tile to a controller. Make it light up, then build a red-and-blue blink pattern with simple blocks.',
    image: colorPatternPhoto,
    imageAlt: 'Hands holding a glowing NextTile LED tile in a dark room',
    to: '/lesson-plans/light-up-a-color-pattern',
  },
]

export default function LessonLibrary() {
  return (
    <main className="lesson-library">
      <h1>Lesson Plans</h1>

      <div className="lesson-list">
        {lessons.map((lesson) => (
          <Link key={lesson.title} to={lesson.to} className="lesson-card">
            <img className="lesson-image" src={lesson.image} alt={lesson.imageAlt} />
            <div className="lesson-body">
              <h2>{lesson.title}</h2>
              <ul className="lesson-tags">
                {lesson.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
              <p>{lesson.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  )
}
