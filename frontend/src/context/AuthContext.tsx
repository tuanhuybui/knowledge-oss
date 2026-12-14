import React, { createContext, useContext, useState, ReactNode } from 'react';

type AuthMode = 'login' | 'register';

interface AuthContextType {
  lang: 'Vietnamese' | 'English';
  setLang: (lang: 'Vietnamese' | 'English') => void;
  authMode: AuthMode;
  setAuthMode: (mode: AuthMode) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
  initialLang?: 'Vietnamese' | 'English';
  initialAuthMode?: AuthMode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ 
  children, 
  initialLang = 'Vietnamese',
  initialAuthMode = 'login' 
}) => {
  const [lang, setLang] = useState<'Vietnamese' | 'English'>(initialLang);
  const [authMode, setAuthMode] = useState<AuthMode>(initialAuthMode);

  return (
    <AuthContext.Provider value={{ lang, setLang, authMode, setAuthMode }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

