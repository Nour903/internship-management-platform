import { createContext, useContext, useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null); 
  const [isInitializing, setIsInitializing] = useState(true);

  const checkTokenExpiration = (tokenToCheck) => {
    if (!tokenToCheck) return false;
    try {
      const decoded = jwtDecode(tokenToCheck);
      return decoded.exp * 1000 > Date.now();
    } catch (error) {
      return false;
    }
  };

  useEffect(() => {
    const initializeAuth = () => {
      const storedToken = localStorage.getItem('authToken') || sessionStorage.getItem('authToken');

      if (storedToken && checkTokenExpiration(storedToken)) {
        try {
          const decoded = jwtDecode(storedToken);
          if (!decoded.userId || !decoded.role || !decoded.name) {
            throw new Error('Invalid token payload');
          }
          setToken(storedToken);
          setIsAuthenticated(true);
          setRole(decoded.role);
          setUser({ _id: decoded.userId, email: decoded.email, role: decoded.role, name: decoded.name }); // Set user data
        } catch (error) {
          console.error('Error decoding token:', error);
          logout();
        }
      } else {
        logout();
      }

      setIsInitializing(false);
    };

    initializeAuth();

    const interval = setInterval(() => {
      if (token && !checkTokenExpiration(token)) {
        logout();
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [token]);

  const login = (newToken, rememberMe) => {
    try {
      const decoded = jwtDecode(newToken);
      if (!decoded.userId || !decoded.role) {
        throw new Error('Invalid token payload');
      }
      setToken(newToken);
      setIsAuthenticated(true);
      setRole(decoded.role);
      setUser({ _id: decoded.userId, email: decoded.email, role: decoded.role, name: decoded.name }); // Set user data
      if (rememberMe) {
        localStorage.setItem('authToken', newToken);
        sessionStorage.removeItem('authToken');
      } else {
        sessionStorage.setItem('authToken', newToken);
        localStorage.removeItem('authToken');
      }
    } catch (error) {
      console.error('Error decoding token:', error);
      logout();
    }
  };

  const logout = () => {
    setToken(null);
    setIsAuthenticated(false);
    setRole(null);
    setUser(null); // Clear user
    localStorage.removeItem('authToken');
    sessionStorage.removeItem('authToken');
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        isAuthenticated,
        role,
        user, // Include user in context
        name: user?.name || 'Utilisateur',
        isInitializing,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};