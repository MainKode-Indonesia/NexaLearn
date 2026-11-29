import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { UserProfile } from '../../types/lms';

export const BOOTSTRAP_ADMIN_EMAIL = 'mainkode4@gmail.com';

export async function ensureUserDocuments(firebaseUser: FirebaseUser, explicitDisplayName?: string): Promise<UserProfile> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const adminRef = doc(db, 'admins', firebaseUser.uid);
  const leaderboardRef = doc(db, 'leaderboard', firebaseUser.uid);

  const isBootstrap =
    firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified;

  try {
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;

      // If bootstrap admin signs in and isn't promoted yet, sync admin marker & role cleanly
      if (isBootstrap) {
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            grantedBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        }
        if (existing.role !== 'admin') {
          await updateDoc(userRef, {
            role: 'admin',
            updatedAt: serverTimestamp(),
          });
          return { ...existing, role: 'admin' };
        }
      }
      return existing;
    }

    const displayName =
      explicitDisplayName?.trim() ||
      firebaseUser.displayName?.trim() ||
      firebaseUser.email?.split('@')[0] ||
      'Learner';

    const batch = writeBatch(db);
    const initialUserPayload = {
      uid: firebaseUser.uid,
      displayName,
      email: firebaseUser.email || '',
      photoURL: firebaseUser.photoURL || '',
      role: 'student' as const,
      bio: '',
      interests: [] as string[],
      totalXP: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActivityDate: '',
      isSuspended: false,
      privacySettings: {
        showOnLeaderboard: true,
        publicProfile: true,
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(userRef, initialUserPayload);
    batch.set(leaderboardRef, {
      userId: firebaseUser.uid,
      displayName,
      photoURL: firebaseUser.photoURL || '',
      totalXP: 0,
      weeklyXP: 0,
      monthlyXP: 0,
      level: 1,
      currentStreak: 0,
      showOnLeaderboard: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    // Bootstrap admin promotion happens after initial student creation if email matches verified bootstrap email
    if (isBootstrap) {
      await setDoc(adminRef, {
        uid: firebaseUser.uid,
        email: firebaseUser.email || BOOTSTRAP_ADMIN_EMAIL,
        grantedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(userRef, {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
      return { ...initialUserPayload, role: 'admin' };
    }

    return initialUserPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<UserProfile> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(credential.user, { displayName: fullName.trim() });
  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Email verification send is non-blocking if rate-limited
  }
  return ensureUserDocuments(credential.user, fullName.trim());
}

export async function loginWithEmail(email: string, password: string): Promise<UserProfile> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return ensureUserDocuments(credential.user);
}

export async function loginWithGoogle(): Promise<UserProfile> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  return ensureUserDocuments(credential.user);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('You must be signed in to verify your email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName: string;
    photoURL?: string;
    bio?: string;
    interests?: string[];
    privacySettings?: { showOnLeaderboard: boolean; publicProfile: boolean };
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const leaderboardRef = doc(db, 'leaderboard', uid);
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      displayName: updates.displayName.trim(),
      photoURL: updates.photoURL || '',
      bio: updates.bio || '',
      interests: (updates.interests || []).slice(0, 10),
      privacySettings: updates.privacySettings || {
        showOnLeaderboard: true,
        publicProfile: true,
      },
      updatedAt: serverTimestamp(),
    });
    batch.update(leaderboardRef, {
      displayName: updates.displayName.trim(),
      photoURL: updates.photoURL || '',
      showOnLeaderboard: updates.privacySettings?.showOnLeaderboard !== false,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    if (auth.currentUser) {
      await updateProfile(auth.currentUser, {
        displayName: updates.displayName.trim(),
        photoURL: updates.photoURL || null,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
