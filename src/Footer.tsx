import { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import './Footer.css'
import logo from './assets/logo.svg'
import linkedin from './assets/linkedin.svg'
import x from './assets/x.svg'
import instagram from './assets/instagram.svg'

const navColumns = [
  {
    title: 'Products',
    links: [
      { label: 'Controller Tile', to: '/products' },
      { label: 'LED Tile', to: '/products' },
      { label: 'Coming Soon', to: '/products' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Our Story', to: '/about' },
      { label: 'Community', to: '/about' },
      { label: 'Partners', to: '/about' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { label: 'Studio', to: '/simulator' },
      { label: 'Education', to: '/education' },
    ],
  },
]

const socials = [
  { label: 'LinkedIn', icon: linkedin, href: 'https://www.linkedin.com/company/nexttile/' },
  { label: 'X', icon: x, href: 'https://x.com/nexttile' },
  { label: 'Instagram', icon: instagram, href: 'https://www.instagram.com/getnexttile' },
]

export default function Footer() {
  const handleSignUp = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // for sign up
  }

  return (
    <footer className="footer">
      <div className="footer-left">
        <div className="footer-brand">
          <Link to="/" aria-label="home">
            <img src={logo} alt="NextTile" />
          </Link>
          <Link to="/pilot#contact" className="request-pilot">
            Request Pilot
          </Link>
        </div>

        <div className="footer-socials">
          {socials.map((social) => (
            <a key={social.label} href={social.href} aria-label={social.label}>
              <img src={social.icon} alt="" />
            </a>
          ))}
        </div>
      </div>

      <div className="footer-right">
        <div className="sign-up">
          <h2>Sign Up for Updates</h2>
          <form className="footer-signup" onSubmit={handleSignUp}>
            <input
              type="email"
              placeholder="Email Address"
              aria-label="Email Address"
              required
            />
            <button type="submit">Sign up</button>
          </form>
        </div>

        <nav className="footer-nav">
          {navColumns.map((column) => (
            <div key={column.title} className="footer-nav-column">
              <h3>{column.title}</h3>
              {column.links.map((link) => (
                <Link key={link.label} to={link.to}>
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>
    </footer>
  )
}
