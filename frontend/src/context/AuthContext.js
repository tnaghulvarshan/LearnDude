import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // 1. Check for Token on Load & Fetch User
  useEffect(() => {
    const checkUserLoggedIn = async () => {
      const token = localStorage.getItem('token');
      
      if (token) {
        try {
            const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
            
            // Call the new /me endpoint
            const response = await axios.get(`${apiUrl}/api/auth/me`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            
            // Set user data from server response
            setUser(response.data);
        } catch (error) {
            // If token is invalid/expired, clear it
            console.error("Token invalid:", error);
            localStorage.removeItem('token');
            setUser(null);
        }
      }
      setLoading(false);
    };

    checkUserLoggedIn();
  }, []);

  // 2. Login Action (Updated)
  const login = (userData, token) => {
    // ONLY store the token now
    localStorage.setItem('token', token);
    
    // Set user state in memory (React), not localStorage
    setUser(userData);
  };

  // 3. Logout Action (Updated)
  const logout = () => {
    localStorage.removeItem('token'); // Only remove token
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);