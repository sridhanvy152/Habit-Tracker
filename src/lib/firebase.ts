import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: the client is offline.');
    }
    // Permission denied on test/connection is expected under default-deny rules.
  }
}

export function getFriendlyErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'Daily free database quota reached. It resets at midnight Pacific time.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'This sign-in method is not turned on yet in Firebase Console. Enable it under Authentication → Sign-in method (or sign in with Google).';
  }
  if (raw.includes('auth/invalid-phone-number')) {
    return 'Please enter a valid mobile number with country code (for example +919876543210).';
  }
  if (raw.includes('auth/invalid-verification-code')) {
    return 'That 6-digit OTP code does not match. Please double-check and try again.';
  }
  if (raw.includes('auth/code-expired')) {
    return 'That OTP expired. Tap Resend OTP to get a fresh code.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts right now. Please wait a minute and try again.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Try again or reset your password.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Please choose a password with at least 6 characters.';
  }
  if (raw.includes('auth/billing-not-enabled') || raw.includes('auth/quota-exceeded')) {
    return 'SMS OTP quota is not enabled on this Firebase project yet. Use Email & Password or Google, or enable billing in Firebase.';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'You do not have permission for this action. Check your share link or role.';
  }
  if (raw.includes('popup-closed-by-user')) {
    return 'Sign-in was cancelled before finishing.';
  }
  if (raw.includes('network-request-failed')) {
    return 'Network error. Please check your connection and try again.';
  }
  try {
    const parsed = JSON.parse(raw) as FirestoreErrorInfo;
    if (parsed?.error) {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily free database quota reached. It resets at midnight Pacific time.';
      }
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied. Please double-check your share link or role.';
      }
      return parsed.error;
    }
  } catch {
    // plain message
  }
  return raw || 'Something went wrong. Please try again.';
}
