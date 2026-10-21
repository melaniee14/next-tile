import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Products from './pages/products';

function App() {

  return (
    <div id="page">
      <Routes>
        
        <Route path="/" element={<Home/>} />
        <Route path="/Pilot" element={<Pilot/>} />
        <Route path="/education" element={<education/>} />
        <Route path="/about" element={<about/>} />
        <Route path="/products" element={<Products/>} />
      </Routes>
      
    </div>
  )
}

export default App
