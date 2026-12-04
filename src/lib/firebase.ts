import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut as fbSignOut,
  User as FirebaseUser,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  getDoc,
  getDocs,
  collection,
  onSnapshot,
  query,
  limit,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Incident, UserProfile, AuditLogEntry, UserRole, KnowledgeArticle } from '../types';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');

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
  code?: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}

export class CaseMindAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'CaseMindAuthError';
    this.code = code;
  }
}

export function formatAuthError(error: unknown, context?: { operation?: string; path?: string }): string {
  const code = (error as any)?.code || '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (import.meta.env?.DEV) {
    const path = context?.path || null;
    console.error('[CaseMind Auth/Firestore Diagnostic]', {
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
      collection: path ? path.split('/')[0] : null,
      path,
      operation: context?.operation || 'auth',
      uid: auth.currentUser?.uid || null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      errorCode: code || 'unknown',
      message: rawMessage,
    });
  }

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for OAuth sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled before completion.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Sign in with your original provider.';
    case 'auth/network-request-failed':
      return 'Network error during authentication. Check your internet connection and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/user-disabled':
    case 'account-disabled':
      return 'This account has been deactivated by an administrator.';
    case 'email-not-verified':
      return 'Verify your email address using the link sent to your inbox before accessing CaseMind.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'Your account does not have permission to perform this Firestore operation. Ensure your email is verified and your profile is active.';
    default:
      if (rawMessage.toLowerCase().includes('missing or insufficient permissions')) {
        return 'Your account does not have permission to perform this Firestore operation. Ensure your email is verified and your profile is active.';
      }
      return rawMessage || 'Authentication failed. Please try again.';
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const code = (error as any)?.code || 'firestore-error';
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    code,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
    },
    operationType,
    path,
  };
  if (import.meta.env?.DEV) {
    console.warn('Firestore Error Diagnostic:', errInfo);
  }
  throw new CaseMindAuthError(code, formatAuthError(error, { operation: operationType, path: path || undefined }));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or network unavailable.');
    }
    return false;
  }
}

const userRoles: UserRole[] = ['ADMIN', 'MANAGER', 'AGENT', 'VIEWER'];

function profileFromData(
  id: string,
  data: Record<string, unknown>,
  fbUser: FirebaseUser
): UserProfile {
  const role = data.role;
  if (typeof role !== 'string' || !userRoles.includes(role as UserRole)) {
    throw new CaseMindAuthError(
      'invalid-profile-role',
      'Your account has no valid role. Contact a CaseMind administrator.'
    );
  }
  if (data.status === 'DEACTIVATED') {
    throw new CaseMindAuthError(
      'account-disabled',
      'This account has been deactivated by an administrator.'
    );
  }

  return {
    id,
    name: typeof data.name === 'string' ? data.name : fbUser.displayName || 'CaseMind User',
    email: fbUser.email || (typeof data.email === 'string' ? data.email : ''),
    avatar: typeof data.avatar === 'string' ? data.avatar : fbUser.photoURL || '',
    role: role as UserRole,
    team: typeof data.team === 'string' ? data.team : 'Unassigned',
    activeSince:
      typeof data.activeSince === 'string' ? data.activeSince : new Date().toISOString(),
    orgId: typeof data.orgId === 'string' ? data.orgId : 'org-acme-sre',
    status: data.status === 'DEACTIVATED' ? 'DEACTIVATED' : 'ACTIVE',
    mfaEnabled: typeof data.mfaEnabled === 'boolean' ? data.mfaEnabled : false,
  };
}

// In-flight deduplication prevents concurrent create race conditions between signInWithGoogle and onAuthStateChanged
const inFlightProfileRequests = new Map<string, Promise<UserProfile>>();

export async function getOrCreateUserProfile(
  fbUser: FirebaseUser,
  options: { allowUnverifiedBootstrap?: boolean } = {}
): Promise<UserProfile> {
  if (!fbUser.email) {
    throw new CaseMindAuthError('missing-email', 'An email address is required on your identity.');
  }
  if (!options.allowUnverifiedBootstrap && !fbUser.emailVerified) {
    throw new CaseMindAuthError(
      'email-not-verified',
      'Verify your email address before accessing CaseMind.'
    );
  }

  const existingPromise = inFlightProfileRequests.get(fbUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const userPath = `users/${fbUser.uid}`;
    const userRef = doc(db, 'users', fbUser.uid);

    // Refresh ID token so Firestore Security Rules see current email_verified & email claims
    await fbUser.getIdToken(true);

    let snapshot;
    try {
      snapshot = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    if (snapshot.exists()) {
      return profileFromData(fbUser.uid, snapshot.data(), fbUser);
    }

    const avatarUrl = (fbUser.photoURL || '').slice(0, 950);
    const displayName = (fbUser.displayName || fbUser.email!.split('@')[0] || 'CaseMind User').slice(0, 100);

    const newProfile: UserProfile = {
      id: fbUser.uid,
      name: displayName,
      email: fbUser.email!,
      avatar: avatarUrl,
      role: 'VIEWER',
      team: 'Unassigned',
      activeSince: new Date().toISOString(),
      orgId: 'org-acme-sre',
      status: 'ACTIVE',
    };

    try {
      await setDoc(userRef, newProfile);
      return newProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }
  })();

  inFlightProfileRequests.set(fbUser.uid, task);
  try {
    return await task;
  } finally {
    inFlightProfileRequests.delete(fbUser.uid);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  try {
    await setPersistence(auth, browserSessionPersistence);
    const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!user.emailVerified) {
      throw new CaseMindAuthError(
        'email-not-verified',
        'Your email is not verified yet. Please verify your email or resend the verification link.'
      );
    }
    return await getOrCreateUserProfile(user);
  } catch (err) {
    if (err instanceof CaseMindAuthError) throw err;
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'signInWithEmail' }));
  }
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<void> {
  try {
    await setPersistence(auth, browserSessionPersistence);
    const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(user, { displayName: name.trim() });
    await sendEmailVerification(user);
    // Create restricted initial VIEWER profile cleanly; if offline/transient, first verified login recovers idempotently
    try {
      await getOrCreateUserProfile(user, { allowUnverifiedBootstrap: true });
    } catch (profileErr) {
      if (import.meta.env?.DEV) {
        console.warn('Initial profile bootstrap deferred until first verified login:', profileErr);
      }
    }
  } catch (err) {
    if (err instanceof CaseMindAuthError) throw err;
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'registerWithEmail' }));
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new CaseMindAuthError(
      'no-current-user',
      'Sign in with your email and password first to resend the verification email.'
    );
  }
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'sendEmailVerification' }));
  }
}

export async function verifyAndCompleteSignIn(): Promise<UserProfile> {
  const user = auth.currentUser;
  if (!user) {
    throw new CaseMindAuthError(
      'no-current-user',
      'No active sign-in session found. Please sign in again.'
    );
  }
  try {
    await user.reload();
    await user.getIdToken(true);
    if (!user.emailVerified) {
      throw new CaseMindAuthError(
        'email-not-verified',
        'Email is still not verified. Click the link in your inbox, then try again.'
      );
    }
    return await getOrCreateUserProfile(user);
  } catch (err) {
    if (err instanceof CaseMindAuthError) throw err;
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'verifyAndCompleteSignIn' }));
  }
}

export async function resetPassword(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'resetPassword' }));
  }
}

export async function signInWithGoogle(useRedirectFallback = false): Promise<UserProfile | null> {
  try {
    await setPersistence(auth, browserSessionPersistence);
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    if (useRedirectFallback) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }

    const result = await signInWithPopup(auth, googleProvider);
    if (!result.user.emailVerified) {
      await fbSignOut(auth);
      throw new CaseMindAuthError(
        'email-not-verified',
        'Google did not confirm a verified email address.'
      );
    }
    return await getOrCreateUserProfile(result.user);
  } catch (err) {
    if (err instanceof CaseMindAuthError) throw err;
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'signInWithGoogle' }));
  }
}

export async function completeGoogleRedirectSignIn(): Promise<UserProfile | null> {
  try {
    const result = await getRedirectResult(auth);
    if (!result || !result.user) return null;
    if (!result.user.emailVerified) {
      await fbSignOut(auth);
      throw new CaseMindAuthError(
        'email-not-verified',
        'Google did not confirm a verified email address.'
      );
    }
    return await getOrCreateUserProfile(result.user);
  } catch (err) {
    if (err instanceof CaseMindAuthError) throw err;
    throw new CaseMindAuthError((err as any)?.code || 'auth-error', formatAuthError(err, { operation: 'completeGoogleRedirectSignIn' }));
  }
}

export async function signOutUser(): Promise<void> {
  await fbSignOut(auth);
}

export async function listUserProfiles(): Promise<UserProfile[]> {
  try {
    const snapshot = await getDocs(collection(db, 'users'));
    return snapshot.docs.map((userDoc) => {
      const data = userDoc.data();
      const fbUser = auth.currentUser;
      if (fbUser && userDoc.id === fbUser.uid) {
        return profileFromData(userDoc.id, data, fbUser);
      }
      const role = data.role;
      if (typeof role !== 'string' || !userRoles.includes(role as UserRole)) {
        throw new Error(`User ${userDoc.id} has an invalid role.`);
      }
      return {
        id: userDoc.id,
        name: typeof data.name === 'string' ? data.name : 'CaseMind User',
        email: typeof data.email === 'string' ? data.email : '',
        avatar: typeof data.avatar === 'string' ? data.avatar : '',
        role: role as UserRole,
        team: typeof data.team === 'string' ? data.team : 'Unassigned',
        activeSince: typeof data.activeSince === 'string' ? data.activeSince : '',
        orgId: typeof data.orgId === 'string' ? data.orgId : 'org-acme-sre',
        status: data.status === 'DEACTIVATED' ? 'DEACTIVATED' : 'ACTIVE',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleInFirestore(userId: string, role: UserRole): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', userId), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function saveIncidentToFirestore(incident: Incident): Promise<void> {
  const path = `incidents/${incident.id}`;
  try {
    const clean = JSON.parse(JSON.stringify(incident));
    await setDoc(doc(db, 'incidents', incident.id), clean, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveKnowledgeArticleToFirestore(article: KnowledgeArticle): Promise<void> {
  const path = `knowledgeArticles/${article.id}`;
  try {
    const clean = JSON.parse(JSON.stringify(article));
    await setDoc(doc(db, 'knowledgeArticles', article.id), clean, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeToKnowledgeArticles(
  onUpdate: (articles: KnowledgeArticle[]) => void,
  onError?: (error: Error) => void
): () => void {
  const path = 'knowledgeArticles';
  try {
    const q = query(collection(db, path), limit(50));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: KnowledgeArticle[] = [];
        snapshot.forEach((docSnap) => {
          items.push(docSnap.data() as KnowledgeArticle);
        });
        if (items.length > 0) onUpdate(items);
      },
      (error) => {
        console.warn('Knowledge subscription note:', error.message);
        if (onError) onError(error);
      }
    );
  } catch (err) {
    console.warn('Failed to attach knowledge listener:', err);
    return () => {};
  }
}

export async function listAuditLogsFromFirestore(): Promise<AuditLogEntry[]> {
  try {
    const snapshot = await getDocs(query(collection(db, 'auditLogs'), limit(100)));
    return snapshot.docs.map((d) => d.data() as AuditLogEntry);
  } catch (err) {
    console.warn('Audit logs fetch note:', err);
    return [];
  }
}

export async function logAuditToFirestore(entry: AuditLogEntry): Promise<void> {
  const path = `auditLogs/${entry.id}`;
  try {
    await setDoc(doc(db, 'auditLogs', entry.id), entry);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeToIncidents(
  onUpdate: (incidents: Incident[]) => void,
  onError?: (error: Error) => void
): () => void {
  const path = 'incidents';
  try {
    const q = query(collection(db, path), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const incidents: Incident[] = [];
        snapshot.forEach((docSnap) => {
          incidents.push(docSnap.data() as Incident);
        });
        if (incidents.length > 0) {
          onUpdate(incidents);
        }
      },
      (error) => {
        console.warn('Incident subscription note:', error.message);
        if (onError) onError(error);
      }
    );
    return unsubscribe;
  } catch (err) {
    console.warn('Failed to attach snapshot listener:', err);
    return () => {};
  }
}
