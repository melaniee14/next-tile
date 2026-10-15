import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';

function App() {

  return (
    <div id="page">
      <Routes>
        
        <Route path="/" element={<Home/>} />
        <Route path="/Pilot" element={<Pilot/>} />
        <Route path="/education" element={<education/>} />
        <Route path="/about" element={<about/>} />
      </Routes>
      
    </div>
  )
}

export default App
