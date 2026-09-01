const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.header('Authorization');

  if (!authHeader) {
    return res.status(401).json({ message: 'Access Denied: Please log in to continue.' });
  }

  // Remove "Bearer " prefix if present (case-insensitive)
  let tokenString = authHeader;
  if (tokenString.toLowerCase().startsWith('bearer ')) {
    tokenString = tokenString.slice(7).trim();
  } else {
    tokenString = tokenString.trim();
  }

  // Check for literal 'null', 'undefined', or empty string from localStorage
  if (!tokenString || tokenString === 'null' || tokenString === 'undefined') {
    return res.status(401).json({ message: 'Access Denied: Please log in to continue.' });
  }

  try {
    const verified = jwt.verify(tokenString, process.env.JWT_SECRET);
    req.user = verified; // Attach user info (id) to the request
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ message: 'Invalid authentication token. Please log in again.' });
  }
};

module.exports = verifyToken;