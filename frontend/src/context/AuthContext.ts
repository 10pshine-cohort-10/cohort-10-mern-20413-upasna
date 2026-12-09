
import { createContext } from 'react';
import type { User, LoginInput } from '../types';

export interface AuthContextValue {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    login: (input: LoginInput) => Promise<void>;
    logout: () => void;
    logoutIfCurrent: () => boolean;
}

export const AuthContext = createContext<
    AuthContextValue | undefined
>(undefined);
