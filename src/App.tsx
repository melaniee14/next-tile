import './App.css'
import { Routes, Route } from "react-router-dom";
import Home from './pages/Home';
import Pilot from './pages/Pilot';

function App() {

  return (
    <div id="page">
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/pilot" element={<Pilot/>} />
      </Routes>
      
    </div>
  )
}

export default App
