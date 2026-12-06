import { Link, NavLink } from 'react-router-dom'
import logo from '../assets/nexttile-logo.png'
import './header.css'

const links = [
  { label: 'Products', to: '/products' },
  { label: 'Education', to: '/education' },
  { label: 'Community', to: '/community' },
  { label: 'About', to: '/about' },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'header-pill active' : 'header-pill'

export default function Header() {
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
                <NavLink to={link.to} className={navClass}>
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
