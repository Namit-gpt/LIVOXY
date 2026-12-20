import {initializeApp, getApps} from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Persist auth sessions cleanly across Web, Electron (.exe), and Capacitor Android (.apk) restarts
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback safely if storage is restricted
});

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({prompt: 'select_account'});

export type AppRuntime = 'web' | 'electron' | 'android';

export function getAppRuntime(): AppRuntime {
  if (typeof window === 'undefined') return 'web';
  const win = window as unknown as {
    livoxyDesktop?: {isDesktop?: boolean};
    Capacitor?: {isNativePlatform?: () => boolean; getPlatform?: () => string};
  };
  if (win.livoxyDesktop?.isDesktop || /Electron/i.test(navigator.userAgent)) {
    return 'electron';
  }
  if (
    win.Capacitor?.isNativePlatform?.() ||
    win.Capacitor?.getPlatform?.() === 'android' ||
    /; wv\)/i.test(navigator.userAgent)
  ) {
    return 'android';
  }
  return 'web';
}

/**
 * Google OAuth popups are blocked by Google inside Android WebViews (403 disallowed_useragent)
 * and Electron embedded windows. Email & Password works natively across all three runtimes.
 */
export function supportsGooglePopupSignIn(): boolean {
  return getAppRuntime() === 'web';
}

export async function signInWithGooglePopup(): Promise<User> {
  const credential = await signInWithPopup(auth, googleAuthProvider);
  return credential.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function signUpWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName.trim();
  if (cleanName) {
    await updateProfile(credential.user, {displayName: cleanName}).catch(() => {});
  }
  return credential.user;
}

export async function resetPasswordWithEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function formatFirebaseAuthError(err: unknown): {
  title: string;
  detail: string;
  needsConsoleEnable?: boolean;
} {
  const code = (err as {code?: string})?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return {title: 'Invalid email address', detail: 'Please enter a valid email address.'};
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return {
        title: 'Incorrect email or password',
        detail: 'Check your credentials and try again, or create a new account.',
      };
    case 'auth/email-already-in-use':
      return {
        title: 'Account already exists',
        detail: 'An account with this email already exists. Switch to Sign In instead.',
      };
    case 'auth/weak-password':
      return {
        title: 'Password too short',
        detail: 'Use at least 6 characters for your password.',
      };
    case 'auth/too-many-requests':
      return {
        title: 'Too many attempts',
        detail: 'Please wait a moment before trying again.',
      };
    case 'auth/network-request-failed':
      return {
        title: 'No internet connection',
        detail: 'Connect to the internet to sign in, or choose Continue Offline.',
      };
    case 'auth/operation-not-allowed':
      return {
        title: 'Enable Email/Password in Firebase',
        detail:
          'In Firebase Console → Authentication → Sign-in method, enable Email/Password so EXE & APK accounts can sign in. You can continue offline in the meantime.',
        needsConsoleEnable: true,
      };
    case 'auth/unauthorized-domain':
      return {
        title: 'Domain not authorized for popup sign-in',
        detail: 'Use Email & Password sign-in here, which works on Desktop and Android builds.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {title: 'Sign-in cancelled', detail: 'You closed the sign-in window before finishing.'};
    default:
      return {
        title: 'Could not complete sign-in',
        detail: 'Please try again or use Continue Offline to enter your workspace.',
      };
  }
}
