import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { secrets } from '../config/secrets';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    accountType: string;
    sessionId: string;
  };
}

export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  // Try to get token from Authorization header first
  let token: string | undefined;
  const authHeader = req.headers['authorization'];
  
  if (authHeader && authHeader.split(' ')[1]) {
    token = authHeader.split(' ')[1];
  } else if (req.body && req.body.token) {
    // Fallback to request body if token is provided there
    token = req.body.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required. Provide token in Authorization header (Bearer <token>) or request body ({"token": "<token>"})'
    });
  }

  jwt.verify(token, secrets.JWT_SECRET, (err: any, decoded: any) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    
    req.user = decoded;
    next();
  });
};

export const authorizeRoles = (...roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.accountType)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions'
      });
    }

    next();
  };
};
