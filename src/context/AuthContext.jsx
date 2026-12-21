import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('thabat_token') || null;
    }
    return null;
  });
  const [currentUser, setCurrentUser] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('thabat_user');
        return cached ? JSON.parse(cached) : null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [loading, setLoading] = useState(true);

  // Refresh the cached session in the background. A failed validation must
  // never sign the user out — only an explicit logout does that.
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error("Session could not be refreshed");
        return res.json();
      })
      .then(data => {
        if (data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('thabat_user', JSON.stringify(data.user));
        }
      })
      .catch(() => {
        // Keep the cached user and token so transient network or server errors
        // do not interrupt the participant's session.
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  const persistSession = (nextToken, user) => {
    setToken(nextToken);
    setCurrentUser(user);
    localStorage.setItem('thabat_token', nextToken);
    if (user) {
      localStorage.setItem('thabat_user', JSON.stringify(user));
    }
  };

  const login = async (email) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || "Login request failed");
      err.code = data.code;
      throw err;
    }

    return data; // { requiresOtp, email, message }
  };

  const register = async (userData) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Registration failed");
    }

    return data; // { requiresOtp, email, message }
  };

  const verifyOtp = async (email, otp) => {
    const res = await fetch(`${API_BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Verification failed");
    }

    persistSession(data.token, data.user);
    return data.user;
  };

  const resendOtp = async (email) => {
    const res = await fetch(`${API_BASE}/auth/resend-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || "Failed to resend code");
      err.code = data.code;
      throw err;
    }

    return data;
  };

  // Dedicated administrator sign-in (email + password)
  const adminLogin = async (email, password) => {
    const res = await fetch(`${API_BASE}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Administrator login failed");
    }

    persistSession(data.token, data.user);
    return data.user;
  };

  // Request an administrator password-reset / change OTP by email
  const requestAdminPasswordOtp = async (email) => {
    const res = await fetch(`${API_BASE}/auth/admin/request-password-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to send administrator password reset code");
    }
    return data;
  };

  // Complete a forgotten-password reset using the emailed OTP
  const resetAdminPassword = async (email, otp, newPassword) => {
    const res = await fetch(`${API_BASE}/auth/admin/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to reset administrator password");
    }
    return data;
  };

  // Change password from inside the authenticated admin console using an OTP
  const changeAdminPassword = async ({ otp, newPassword, currentPassword }) => {
    const res = await fetch(`${API_BASE}/auth/admin/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ otp, newPassword, currentPassword })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to change administrator password");
    }
    return data;
  };

  const logout = () => {
    setToken(null);
    setCurrentUser(null);
    localStorage.removeItem('thabat_token');
    localStorage.removeItem('thabat_user');
  };

  const refreshUser = async () => {
    if (!token) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('thabat_user', JSON.stringify(data.user));
        }
        return data.user;
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        token,
        loading,
        isAuthenticated: !!currentUser,
        isAdmin: currentUser?.role === 'admin',
        login,
        register,
        verifyOtp,
        resendOtp,
        adminLogin,
        requestAdminPasswordOtp,
        resetAdminPassword,
        changeAdminPassword,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
