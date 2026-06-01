import jwt from 'jsonwebtoken';

export const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  console.log('Authorization header:', authHeader);

 
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization header missing or malformed' });
  }

  const token = authHeader.split(' ')[1];
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Decoded token:', decoded);
    
    // Validate token structure
    if (!decoded.role || !decoded.userId) {
      console.error('Invalid token payload:', decoded);
      return res.status(401).json({ error: 'Invalid token structure' });
    }
    
    req.user = {
      id: decoded.userId,
      role: decoded.role,
      name: decoded.name,
      email: decoded.email
    };
    next();
  } catch (error) {
    console.error('Token verification failed:', error.message);
    const status = error.name === 'TokenExpiredError' ? 401 : 403;
    res.status(status).json({ 
      error: 'Authentication failed',
      details: error.message 
    });
  }
};

export const authorize = (allowedRoles) => {
  return (req, res, next) => {
    console.log('Authorization check for roles:', allowedRoles);
    console.log('User from token:', req.user);

    if (!req.user) {
      console.error('Authorization failed: No user in request');
      return res.status(403).json({ error: 'Not authenticated' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      console.error(`Role mismatch: User has ${req.user.role}, required one of [${allowedRoles}]`);
      return res.status(403).json({ 
        error: 'Forbidden',
        details: `Requires one of these roles: ${allowedRoles.join(', ')}` 
      });
    }
    console.log('Authenticated user:', req.user);
    next();
  };
};