import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const CHIEF_ADMIN_EMAIL = 'sebabd543@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function emailToDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'settings', 'app'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client is currently offline; retrying via long-polling.');
    }
  }
}

export function formatFirebaseAuthErrorBn(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/operation-not-allowed/i.test(msg)) {
    return 'Email/Password লগইন চালু করতে Firebase Console > Authentication > Sign-in method থেকে "Email/Password" অপশনটি Enable করুন।';
  }
  if (/wrong-password|invalid-credential/i.test(msg)) {
    return 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।';
  }
  if (/user-not-found/i.test(msg)) {
    return 'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি। প্রথমে Google দিয়ে লগইন করুন অথবা নতুন অ্যাকাউন্ট তৈরি করুন।';
  }
  if (/email-already-in-use/i.test(msg)) {
    return 'এই ইমেইলটি ইতিমধ্যে নিবন্ধিত আছে। লগইন করার চেষ্টা করুন।';
  }
  if (/weak-password/i.test(msg)) {
    return 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।';
  }
  if (/requires-recent-login/i.test(msg)) {
    return 'নিরাপত্তার জন্য পুনরায় লগইন করে পাসওয়ার্ড পরিবর্তন করুন।';
  }
  if (/popup-closed-by-user/i.test(msg)) {
    return 'লগইন পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।';
  }
  if (/unauthorized-domain/i.test(msg)) {
    return 'এই ডোমেইনটি Firebase Authentication > Authorized domains-এ যুক্ত নেই।';
  }
  if (/too-many-requests/i.test(msg)) {
    return 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
  }
  if (/Quota exceeded/i.test(msg)) {
    return 'ফায়ারবেসের দৈনিক ফ্রি কোটা শেষ হয়েছে। আগামীকাল (midnight Pacific) পুনরায় রিসেট হবে।';
  }
  return msg || 'ফায়ারবেস ত্রুটি ঘটেছে।';
}
