import React, { useState, useEffect, useCallback, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, message } from 'antd';
import Login from './components/auth/Login';
import Dashboard from './components/dashboard/Dashboard';
import { getCurrentUser, isAuthenticated, logout } from './services/auth';
import './App.css';

const IDLE_TIMEOUT = 5 * 60 * 1000; // 5 minutes in milliseconds

function App() {
  const [user, setUser] = useState(getCurrentUser());
  const [authenticated, setAuthenticated] = useState(isAuthenticated());
  const timerRef = useRef(null);
  const warningRef = useRef(null);

  const handleLogout = useCallback(() => {
    message.warning('Session expired due to inactivity');
    setUser(null);
    setAuthenticated(false);
    logout();
  }, []);

  const resetTimer = useCallback(() => {
    if (!authenticated) return;

    // Clear existing timers
    if (timerRef.current) clearTimeout(timerRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);

    // Warning at 4 minutes
    warningRef.current = setTimeout(() => {
      message.info('Session will expire in 1 minute due to inactivity');
    }, IDLE_TIMEOUT - 60000);

    // Logout at 5 minutes
    timerRef.current = setTimeout(() => {
      handleLogout();
    }, IDLE_TIMEOUT);
  }, [authenticated, handleLogout]);

  useEffect(() => {
    if (!authenticated) return;

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];

    const handleActivity = () => {
      resetTimer();
    };

    events.forEach(event => {
      window.addEventListener(event, handleActivity);
    });

    resetTimer();

    return () => {
      events.forEach(event => {
        window.removeEventListener(event, handleActivity);
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      if (warningRef.current) clearTimeout(warningRef.current);
    };
  }, [authenticated, resetTimer]);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setAuthenticated(true);
  };

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#e94560',
          borderRadius: 8,
        },
      }}
    >
      <Router>
        <Routes>
          <Route
            path="/login"
            element={
              authenticated ?
                <Navigate to="/dashboard" /> :
                <Login onLoginSuccess={handleLoginSuccess} />
            }
          />
          <Route
            path="/dashboard/*"
            element={
              authenticated ?
                <Dashboard user={user} /> :
                <Navigate to="/login" />
            }
          />
          <Route path="*" element={<Navigate to={authenticated ? "/dashboard" : "/login"} />} />
        </Routes>
      </Router>
    </ConfigProvider>
  );
}

export default App;