import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../firebase';
import { ALLOWED_SIGNIN_EMAIL, isAllowedSignInEmail } from '../constants/auth';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && !isAllowedSignInEmail(firebaseUser.email)) {
        setAuthError(
          `Access restricted. Only ${ALLOWED_SIGNIN_EMAIL} is authorized to sign on to this commercial portal.`
        );
        setUser(null);
        setLoading(false);
        await signOut(auth).catch(() => {});
        return;
      }
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      if (!isAllowedSignInEmail(result.user.email)) {
        await signOut(auth).catch(() => {});
        setAuthError(
          `Access restricted. Only ${ALLOWED_SIGNIN_EMAIL} is authorized to sign on to this commercial portal.`
        );
        return null;
      }
      return result.user;
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-on window was closed before completing authentication.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the sign-on popup. Please allow popups and try again.');
      } else {
        setAuthError('Unable to complete sign-on right now. Please try again.');
      }
      return null;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        signInWithGoogle,
        signOutUser,
        getIdToken,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
