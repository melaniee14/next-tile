import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Education from './pages/Education';
import About from './pages/About'
import Products from './pages/Products';


function App() {

  return (
    <div id="page">
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/products" element={<Products/>} />
        <Route path="/education" element={<Education/>} />
        <Route path="/pilot" element={<Pilot/>} />
        <Route path="/about" element={<About/>} />
      </Routes>
    </div>
  )
}

export default App
