import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Education from './pages/Education';
<<<<<<< HEAD
import About from './pages/About';
=======
import About from './pages/About'
import Products from './pages/Products';
import Footer from './Footer';

>>>>>>> main

function App() {

  return (
    <div id="page">
      <Routes>
<<<<<<< HEAD
        <Route path="/" element={<Home />} />
        <Route path="/pilot" element={<Pilot />} />
        <Route path="/education" element={<Education />} />
        <Route path="/About" element={<About />} />
      </Routes>
=======
        <Route path="/" element={<Home/>} />
        <Route path="/products" element={<Products/>} />
        <Route path="/education" element={<Education/>} />
        <Route path="/pilot" element={<Pilot/>} />
        <Route path="/about" element={<About/>} />
      </Routes>
      <Footer/>
>>>>>>> main
    </div>
  )
}

export default App
