import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Education from './pages/education';
import About from './pages/about'
import Products from './pages/products';
import Community from './pages/community';
import Header from './components/Header';


function App() {

  return (
    <div id="page">
      <Header />
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/products" element={<Products/>} />
        <Route path="/education" element={<Education/>} />
        <Route path="/community" element={<Community/>} />
        <Route path="/pilot" element={<Pilot/>} />
        <Route path="/about" element={<About/>} />
      </Routes>
    </div>
  )
}

export default App
