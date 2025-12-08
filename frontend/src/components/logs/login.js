import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FcGoogle } from 'react-icons/fc';
import axios from 'axios';
import { toast, Toaster } from 'react-hot-toast';

// 1. Import the Context Hook
import { useAuth } from '../../context/AuthContext'; 

const Login = () => {
  const navigate = useNavigate();
  
  // 2. Get the login function from Context (The Brain)
  const { login } = useAuth(); 

  const [formData, setFormData] = useState({
    email: '', 
    password: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); 

    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      
      const response = await axios.post(`${apiUrl}/api/auth/login`, {
        email: formData.email, 
        password: formData.password
      });

      toast.success('Login Successful!');
      
      // 3. USE CONTEXT LOGIN (Critical Fix)
      // This automatically sets localStorage AND updates the Navbar
      login(response.data.user, response.data.token);

      // Redirect immediately
      navigate('/'); 

    } catch (error) {
      console.error(error);
      const errorMsg = error.response?.data?.message || 'Login failed';
      toast.error(errorMsg);
    }
  };

  return (
    <div className="d-flex justify-content-center align-items-center min-vh-100 bg-light">
      <Toaster position="top-center" reverseOrder={false} />
      
      <div className="card p-5 shadow-sm" style={{ width: '450px', borderRadius: '1rem' }}>
        <div className="text-center mb-4">
          <h2 className="fw-bold text-dark">Welcome back</h2>
          <p className="text-muted">Please enter your details.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Email or Mobile Number</label>
            <input 
              type="text" 
              name="email" 
              className="form-control" 
              placeholder="Enter your email or mobile" 
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">Password</label>
            <input 
              type="password" 
              name="password"
              className="form-control" 
              placeholder="Password"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>

          <div className="d-flex justify-content-between mb-4">
            <Link to="/forgot-password" style={{ textDecoration: 'none' }}>Forgot password</Link>
          </div>

          <div className="d-grid gap-2">
            <button type="submit" className="btn btn-dark fw-semibold">Login</button>
            {/* <button type="button" className="btn btn-outline-secondary d-flex align-items-center justify-content-center gap-2 fw-semibold">
              <FcGoogle size={24} />
              Sign in with Google
            </button> */}
          </div>
        </form>

        <div className="text-center mt-4 text-muted">
          Don’t have an account? <Link to="/signup" className="fw-bold text-dark" style={{ textDecoration: 'none' }}>Sign up for free</Link>
        </div>
      </div>
    </div>
  );
};

export default Login;