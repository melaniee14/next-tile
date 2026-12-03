import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';
import Education from './pages/Education';
import About from './pages/About';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Community from './pages/community';
import Header from './components/Header';
import Footer from './Footer';

function App() {

  return (
    <div id="page">
      <Header />
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/products" element={<Products/>} />
        <Route path="/products/:slug" element={<ProductDetail/>} />
        <Route path="/education" element={<Education/>} />
        <Route path="/community" element={<Community/>} />
        <Route path="/pilot" element={<Pilot/>} />
        <Route path="/about" element={<About/>} />
      </Routes>
      <Footer/>

    </div>
  )
}

export default App
