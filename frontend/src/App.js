import './App.css';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Toaster } from 'react-hot-toast'; 
import Upload from "./components/uploads/index";
// 1. IMPORT THE PROVIDER (The Electricity)
import { AuthProvider } from '../src/context/AuthContext'; 
import PrivateRoute from './components/routes/PrivateRoute'; 

import Navbar from "./components/navbar/index";
import Home from "./components/home/index";
import Login from "./components/logs/login";
import Signup from "./components/logs/signup"; 
import Modules from "./components/modules/index";
import DocumentView from "./components/documents/DocumentView";
 import Tests from "./components/Tests/index";
import Quiz from "./components/quiz/index";
function App() {
  return (
    // 2. WRAP EVERYTHING inside AuthProvider
    <AuthProvider>
      <Router>
        <div className="App">
          <Toaster position="top-center" />
          
          <Navbar />
          
          <Routes>
            <Route path='/' element={<Home />} />
            <Route path='/login' element={<Login />} />
            <Route path='/signup' element={<Signup />} />

            {/* Protected Routes (Require Student Login) */}
            <Route element={<PrivateRoute />}> 
              <Route path='/upload' element={<Upload />} />
              <Route path='/tests' element={<Tests />} />
              <Route path='/modules' element={<Modules />} />
              <Route path="/document/:id" element={<DocumentView />} />
              <Route path="/document/:id/quiz" element={<Quiz />} />
            </Route>
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;