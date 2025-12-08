import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast, Toaster } from 'react-hot-toast';

// 1. Import Context
import { useAuth } from '../../context/AuthContext'; 

const Signup = () => {
  const navigate = useNavigate();
  
  // 2. Get login function
  const { login } = useAuth(); 

  const [formData, setFormData] = useState({
    name: '',
    mobileNo: '',
    email: '',
    password: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); 

    if (formData.mobileNo.length < 10) {
      return toast.error("Please enter a valid mobile number");
    }

    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      
      const response = await axios.post(`${apiUrl}/api/auth/signup`, formData);

      toast.success('Account Created! Logging you in...');
      
      // 3. AUTO LOGIN (Updates Navbar & LocalStorage)
      login(response.data.user, response.data.token);

      // 4. Redirect to Dashboard immediately (instead of Login)
      setTimeout(() => {
        navigate('/');
      }, 1000);

    } catch (error) {
      console.error(error);
      const errorMsg = error.response?.data?.message || 'Signup failed. Try again.';
      toast.error(errorMsg);
    }
  };

  return (
    <div className="d-flex justify-content-center align-items-center min-vh-100 bg-light">
      <Toaster position="top-center" reverseOrder={false} />

      <div className="card p-5 shadow-sm" style={{ width: '450px', borderRadius: '1rem' }}>
        <div className="text-center mb-4">
          <h2 className="fw-bold text-dark">Create an account</h2>
          <p className="text-muted">Please enter your details to sign up.</p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Full Name */}
          <div className="mb-3">
            <label className="form-label fw-semibold">Full Name</label>
            <input 
              type="text" 
              name="name"
              className="form-control" 
              placeholder="Enter your full name" 
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          {/* Mobile Number */}
          <div className="mb-3">
            <label className="form-label fw-semibold">Mobile</label>
            <input 
              type="tel" 
              name="mobileNo"
              className="form-control" 
              placeholder="Enter mobile No" 
              value={formData.mobileNo}
              onChange={handleChange}
              required
            />
          </div>

          {/* Email */}
          <div className="mb-3">
            <label className="form-label fw-semibold">Email</label>
            <input 
              type="email" 
              name="email"
              className="form-control" 
              placeholder="Enter your email" 
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          {/* Password */}
          <div className="mb-4">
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

          {/* Submit Buttons */}
          <div className="d-grid gap-2 mb-4">
            <button type="submit" className="btn btn-dark fw-semibold">Sign up</button>
          </div>
        </form>

        <div className="text-center mt-4 text-muted">
          Already have an account? <Link to="/login" className="fw-bold text-dark" style={{ textDecoration: 'none' }}>Login</Link>
        </div>
      </div>
    </div>
  );
};

export default Signup;