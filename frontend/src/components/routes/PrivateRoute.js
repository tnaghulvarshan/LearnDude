import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';


const PrivateRoute = () => {
  const { user, loading } = useAuth();

  // Show nothing (or a spinner) while checking LocalStorage
  if (loading) return <div className="text-center mt-5">Loading...</div>;

  // If user exists, show the page (Outlet). If not, redirect to Login.
  return user ? <Outlet /> : <Navigate to="/login" />;
};

export default PrivateRoute;