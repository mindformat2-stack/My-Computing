import { deleteApp, initializeApp } from 'firebase/app';
import {
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  type Firestore,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserSessionPersistence).catch(() => {});
}

const FIRESTORE_DATABASE_ID =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId?.trim() ||
  'ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364';

function initOfflineFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        ignoreUndefinedProperties: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      FIRESTORE_DATABASE_ID
    );
  } catch {
    return getFirestore(app, FIRESTORE_DATABASE_ID);
  }
}

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

export const db: Firestore = initOfflineFirestore();
export const googleProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_DRIVE_SCOPES) {
  googleProvider.addScope(scope);
}
googleProvider.setCustomParameters({ prompt: 'select_account' });

let cachedPersonalDriveToken: { token: string; expiresAt: number; email: string } | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedPersonalDriveToken = null;
  } else if (
    cachedPersonalDriveToken &&
    user.email &&
    cachedPersonalDriveToken.email.toLowerCase() !== user.email.toLowerCase()
  ) {
    cachedPersonalDriveToken = null;
  }
});

export function getCachedPersonalDriveToken(): { token: string; email: string } | null {
  if (!cachedPersonalDriveToken) return null;
  if (Date.now() > cachedPersonalDriveToken.expiresAt) {
    cachedPersonalDriveToken = null;
    return null;
  }
  return { token: cachedPersonalDriveToken.token, email: cachedPersonalDriveToken.email };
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
      email: auth.currentUser?.email ? '[redacted-email]' : null,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email ? '[redacted-email]' : null,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInTeacherWithGoogle() {
  if (typeof window !== 'undefined') {
    await setPersistence(auth, browserSessionPersistence).catch(() => {});
  }
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedPersonalDriveToken = {
      token: credential.accessToken,
      expiresAt: Date.now() + 50 * 60 * 1000,
      email: result.user.email ?? '',
    };
  }
  return result.user;
}

export async function connectPersonalGoogleDrive(): Promise<{
  accessToken: string;
  email: string;
  displayName: string;
}> {
  const existing = getCachedPersonalDriveToken();
  if (existing) {
    return {
      accessToken: existing.token,
      email: existing.email,
      displayName: auth.currentUser?.displayName ?? existing.email,
    };
  }
  const driveProvider = new GoogleAuthProvider();
  for (const scope of GOOGLE_DRIVE_SCOPES) {
    driveProvider.addScope(scope);
  }
  driveProvider.setCustomParameters({ prompt: 'consent select_account' });
  const result = await signInWithPopup(auth, driveProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error('Google Drive permission was not granted. Please allow Drive access and try again.');
  }
  cachedPersonalDriveToken = {
    token: accessToken,
    expiresAt: Date.now() + 50 * 60 * 1000,
    email: result.user.email ?? '',
  };
  return {
    accessToken,
    email: result.user.email ?? '',
    displayName: result.user.displayName ?? result.user.email ?? 'Teacher',
  };
}

export async function signInTeacherWithEmailPassword(email: string, password: string) {
  if (typeof window !== 'undefined') {
    await setPersistence(auth, browserSessionPersistence).catch(() => {});
  }
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  const idToken = await credential.user.getIdToken();
  return { user: credential.user, idToken };
}

export async function sendTeacherPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

/**
 * Re-sends a Firebase Auth verification email for a teacher who has not yet verified
 * their email address, using an isolated secondary app so no current session is disrupted.
 */
export async function resendTeacherVerificationEmail(
  email: string,
  password: string
): Promise<{ sent: boolean; alreadyVerified: boolean }> {
  const secondaryName = `staff-verify-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await signInWithEmailAndPassword(
      secondaryAuth,
      email.trim().toLowerCase(),
      password
    );
    if (cred.user.emailVerified) {
      await signOut(secondaryAuth);
      return { sent: false, alreadyVerified: true };
    }
    await sendEmailVerification(cred.user);
    await signOut(secondaryAuth);
    return { sent: true, alreadyVerified: false };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

/**
 * Provisions a new Firebase Auth Email+Password account for an added teacher
 * using an isolated secondary Firebase App instance so the Super Admin stays signed in.
 */
export async function createStaffFirebaseAccount(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ uid: string; email: string; verificationSent: boolean }> {
  const secondaryName = `staff-provisioner-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      params.email.trim().toLowerCase(),
      params.password
    );
    if (params.displayName.trim()) {
      await updateProfile(cred.user, { displayName: params.displayName.trim() });
    }
    let verificationSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    const uid = cred.user.uid;
    const email = cred.user.email ?? params.email.trim().toLowerCase();
    await signOut(secondaryAuth);
    return { uid, email, verificationSent };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export async function signOutTeacherGoogle() {
  cachedPersonalDriveToken = null;
  await signOut(auth);
}
