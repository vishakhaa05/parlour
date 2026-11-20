const jwt = require('jsonwebtoken');
const { getModel } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'parlour_dev_secret_key_8492049182390123';

// Middleware to authenticate user via JWT Bearer Token
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication token required. Please log in.' 
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid or expired session. Please log in again.' 
      });
    }

    const User = getModel('User');
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User account no longer exists.' 
      });
    }

    if (user.status !== 'Active') {
      return res.status(403).json({ 
        success: false, 
        message: `Account is ${user.status.toLowerCase()}. Please contact support.` 
      });
    }

    // Attach user to request
    req.user = {
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ success: false, message: 'Internal authentication error.' });
  }
}

// Middleware to restrict access to Owner or Admin accounts
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role !== 'owner' && req.user.role !== 'admin') {
    return res.status(403).json({ 
      success: false, 
      message: 'Access denied: Admin privileges required.' 
    });
  }
  next();
}

// Optional Auth: populates req.user if token is present, does not reject guests
async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      const User = getModel('User');
      const user = await User.findById(decoded.id);
      if (user && user.status === 'Active') {
        req.user = {
          _id: user._id,
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status
        };
      }
    }
  } catch {
    // Continue as guest
  }
  next();
}

module.exports = {
  authenticateToken,
  requireAdmin,
  optionalAuth,
  JWT_SECRET
};
