import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import { useAuth } from '../../context/AuthContext'; // <--- 1. Import Context Hook

const Navbar = () => {
  const { user, logout } = useAuth(); // <--- 2. Get user & logout function
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(); // <--- 3. Clears Token & User Data from LocalStorage
    navigate("/login"); 
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-light bg-white border-bottom px-4 py-2 sticky-top">
      <div className="container-fluid">
        
        {/* Brand Logo */}
        <Link className="navbar-brand fw-bold fs-4 text-dark" to="/">
          <i className="bi bi-mortarboard-fill text-primary me-2"></i>
          LearnDude
        </Link>

        {/* Mobile Toggle */}
        <button 
          className="navbar-toggler" 
          type="button" 
          data-bs-toggle="collapse" 
          data-bs-target="#navbarContent"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        {/* Navigation Links */}
        <div className="collapse navbar-collapse justify-content-center" id="navbarContent">
          {user ? (
            // ✅ IF LOGGED IN: Show Dashboard Links
            <ul className="navbar-nav align-items-center gap-3">
              <li className="nav-item">
                <Link className="nav-link d-flex align-items-center gap-2 px-3 py-2 rounded bg-dark text-white fw-medium" to="/">
                  <i className="bi bi-speedometer2 fs-5"></i> Dashboard
                </Link>
              </li>
              <NavItem to="/modules" icon="bi-journal-richtext" text="Modules" />
              <NavItem to="/upload" icon="bi bi-collection" text="Add Documents" />
              <NavItem to="/tests" icon="bi-clipboard-check" text="Tests" />
            </ul>
          ) : (
            // ❌ IF NOT LOGGED IN: Show Public Links
            <ul className="navbar-nav align-items-center gap-3">
               <NavItem to="/" icon="bi-house" text="Home" />
               <NavItem to="/about" icon="bi-info-circle" text="About" />
            </ul>
          )}
        </div>

        {/* Right Section: Auth Buttons */}
        <div className="d-flex align-items-center gap-3">
          
          {user ? (
            // ✅ IF LOGGED IN: Show Profile & Logout
            <>
              {/* Notification Bell */}
              

              {/* User Dropdown */}
              <div className="dropdown">
                <button 
                  type="button"
                  className="btn btn-link p-0 d-flex align-items-center text-decoration-none dropdown-toggle" 
                  id="dropdownUser1" 
                  data-bs-toggle="dropdown" 
                  aria-expanded="false"
                >
                  <div 
                    className="rounded-circle bg-light d-flex align-items-center justify-content-center fw-bold border text-dark" 
                    style={{ width: '40px', height: '40px' }}
                  >
                    {/* Show User Initials */}
                    {user.name ? user.name.substring(0,2).toUpperCase() : "U"}
                  </div>
                </button>
                
                <ul className="dropdown-menu dropdown-menu-end text-small shadow" aria-labelledby="dropdownUser1">
                  <li><span className="dropdown-item-text fw-bold">Hi, {user.name}</span></li>
                  <li><hr className="dropdown-divider" /></li>
                  <li>
                    <button className="dropdown-item text-danger d-flex align-items-center" onClick={handleLogout}>
                      <i className="bi bi-box-arrow-right me-2"></i> Logout
                    </button>
                  </li>
                </ul>
              </div>
            </>
          ) : (
            // ❌ IF NOT LOGGED IN: Show Login Button
            <Link to="/login">
              <button className="btn btn-dark rounded-pill px-4 fw-semibold">
                Login
              </button>
            </Link>
          )}

        </div>
      </div>
    </nav>
  );
};

// Helper Component
const NavItem = ({ to, icon, text }) => (
  <li className="nav-item">
    <Link className="nav-link d-flex align-items-center gap-2 text-dark fw-medium" to={to}>
      <i className={`bi ${icon} fs-5`}></i> {text}
    </Link>
  </li>
);

export default Navbar;