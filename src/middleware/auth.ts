import type {NextFunction, Request, Response} from 'express';
import type {DecodedIdToken} from 'firebase-admin/auth';
import {adminAuth} from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export async function verifyIdTokenString(token: string): Promise<DecodedIdToken | null> {
  if (!token || !token.trim()) return null;
  try {
    return await adminAuth.verifyIdToken(token.trim());
  } catch (err) {
    console.error('Firebase ID token verification failed:', err);
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      code: 'AUTH_REQUIRED',
      error: 'Please sign in with Google to use cloud sync and personal-quota AI features.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const decoded = await verifyIdTokenString(token);
  if (!decoded) {
    res.status(401).json({
      code: 'INVALID_TOKEN',
      error: 'Your session expired. Please sign in with Google again.',
    });
    return;
  }

  req.user = decoded;
  next();
};
