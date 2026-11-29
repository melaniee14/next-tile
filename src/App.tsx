import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Education from './pages/Education';
import About from './pages/About';
import Products from './pages/Products';
import Simulator from './pages/Simulator';
import Footer from './Footer';

function App() {

  return (
    <div id="page">
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/products" element={<Products/>} />
        <Route path="/education" element={<Education/>} />
        <Route path="/pilot" element={<Pilot/>} />
        <Route path="/about" element={<About/>} />
        <Route path="/simulator" element={<Simulator/>} />
      </Routes>
      <Footer/>

    </div>
  )
}

export default App
