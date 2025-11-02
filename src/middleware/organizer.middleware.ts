import { Request, Response, NextFunction } from 'express';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    accountType: string;
    sessionId: string;
  };
}

/**
 * Middleware to extract userId from authenticated user and add to request body
 */
export const extractOrganizerId = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }

  // Add userId to request body for use in controller
  req.body.userId = req.user.userId;
  next();
};

