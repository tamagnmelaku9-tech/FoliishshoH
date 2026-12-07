import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { coordinatorProfileService } from '../services/coordinatorApi';
import type { CoordinatorProfile, CoordinatorRole } from '../types/fawlesho';

interface AuthContextValue {
  user: User | null;
  profile: CoordinatorProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  saveShiftAssignment: (input: {
    fullName: string;
    badgeOrPhone: string;
    role: CoordinatorRole;
    assignedStationId: string | null;
  }) => Promise<CoordinatorProfile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CoordinatorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const fetchedProfile = await coordinatorProfileService.getProfile();
        setProfile(fetchedProfile);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to load coordinator profile.',
        );
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.',
      );
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
    setProfile(null);
  }, []);

  const saveShiftAssignment = useCallback(
    async (input: {
      fullName: string;
      badgeOrPhone: string;
      role: CoordinatorRole;
      assignedStationId: string | null;
    }) => {
      const updated = await coordinatorProfileService.updateProfile(input);
      setProfile(updated);
      return updated;
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        signInWithGoogle,
        signOut,
        saveShiftAssignment,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
