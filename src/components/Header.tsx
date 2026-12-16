import { Link, NavLink, useLocation } from 'react-router-dom'
import logo from '../assets/header-logo.svg'
import './header.css'

// `section` lists other routes that belong under a nav item, so it stays highlighted there.
const links: { label: string; to: string; section?: string[] }[] = [
  { label: 'Products', to: '/products' },
  { label: 'Education', to: '/education', section: ['/lesson-plans'] },
  { label: 'Community', to: '/community' },
  { label: 'About', to: '/about' },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'header-pill active' : 'header-pill'

export default function Header() {
  const { pathname } = useLocation()

  return (
    <header className="header">
      <div className="header-main">
        <Link to="/" className="header-logo">
          <img src={logo} alt="NextTile" />
        </Link>

        <nav className="header-nav">
          <ul className="header-pills">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    navClass({ isActive: isActive || !!link.section?.some((path) => pathname.startsWith(path)) })
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <NavLink to="/simulator" className={navClass}>
            Studio
          </NavLink>
        </nav>
      </div>

      <div className="header-actions">
        <Link to="/pilot#contact" className="header-cta">
          Request Pilot
        </Link>
      </div>
    </header>
  )
}
