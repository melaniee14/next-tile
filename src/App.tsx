import './App.css'
import { Routes, Route, useLocation } from "react-router-dom";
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

function App() {
  // The Studio (simulator) has its own top bar and controls its own footer.
  const isStudio = useLocation().pathname.startsWith('/simulator')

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
