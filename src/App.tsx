import './App.css'
import { useEffect } from 'react'
import { Routes, Route, useLocation } from "react-router-dom";
import { findProduct } from './pages/productData'
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Education from './pages/Education';
import About from './pages/About';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Community from './pages/community';
import Simulator from './pages/Simulator';
import LessonLibrary from './pages/LessonLibrary';
import LessonExample from './pages/LessonExample';
import Header from './components/Header';
import Footer from './Footer';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Home',
  '/products': 'Products',
  '/education': 'Education',
  '/lesson-plans': 'Lesson Plans',
  '/lesson-plans/light-up-a-color-pattern': 'Light Up a Color Pattern',
  '/community': 'Community',
  '/pilot': 'Pilot Program',
  '/about': 'About',
  '/simulator': 'Studio',
}

function App() {
  const { pathname } = useLocation()
  // The Studio (simulator) has its own top bar and controls its own footer.
  const isStudio = pathname.startsWith('/simulator')

  useEffect(() => {
    const product = pathname.startsWith('/products/') ? findProduct(pathname.split('/')[2]) : undefined
    const name = PAGE_TITLES[pathname] ?? product?.name
    document.title = name ? `${name} | NextTile` : 'NextTile'
  }, [pathname])

  return (
    <div id="page">
      {!isStudio && <Header />}
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/products" element={<Products/>} />
        <Route path="/products/:slug" element={<ProductDetail/>} />
        <Route path="/education" element={<Education/>} />
        <Route path="/lesson-plans" element={<LessonLibrary/>} />
        <Route path="/lesson-plans/light-up-a-color-pattern" element={<LessonExample/>} />
        <Route path="/community" element={<Community/>} />
        <Route path="/pilot" element={<Pilot/>} />
        <Route path="/about" element={<About/>} />
        <Route path="/simulator" element={<Simulator/>} />
      </Routes>
      {!isStudio && <Footer/>}

    </div>
  )
}

export default App
