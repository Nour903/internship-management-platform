import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AdminDashboard from "./pages/AdminDashboard";
import SupervisorDashboard from "./pages/SupervisorDashboard";
import InternSelection from "./pages/InternSelection";
import InternDashboard from "./pages/InternDashboard";
import ChatPage from './pages/ChatPage';
import Inspiration from "./pages/Inspiration";
import Statistiques from "./pages/Statistiques";
import InternshipDetails from "./pages/InternshipDetails";
import { AuthProvider } from "./contexts/AuthContext";
import AccessCodeVerification from './components/AccessCodeVerification';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { SocketProvider } from './contexts/SocketContext';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { role, isInitializing } = useAuth();

  if (isInitializing) return <div>Loading...</div>; 
  if (!role) return <Navigate to="/" replace />;
  if (!allowedRoles.includes(role)) return <Navigate to="/" replace />;

  return children;
};


function App() {
  return (
    <AuthProvider>
       <SocketProvider> 
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/reset-password" element={ <ResetPassword />} />
      
      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      
      {/* Supervisor Routes */}
      <Route
        path="/supervisor"
        element={
          <ProtectedRoute allowedRoles={['supervisor']}>
            <SupervisorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
          path="/internships/:id"
          element={
            <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
              <InternshipDetails />
            </ProtectedRoute>
          }
      />
        
      {/* Intern Selection (Assuming admin/supervisor access) */}
      <Route
        path="/intern-selection"
        element={
          <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
            <InternSelection />
          </ProtectedRoute>
        }
      />
      <Route
       path="/verify-access"
       element={
        <ProtectedRoute allowedRoles={['intern']}>
          <AccessCodeVerification />
        </ProtectedRoute>
        }
      />
      
      {/* Intern Dashboard */}
      <Route
        path="/intern"
        element={
          <ProtectedRoute allowedRoles={['intern']}>
            <InternDashboard />
          </ProtectedRoute>
        }
      />

      {/* Chat Page */}
      <Route
        path="/chat"
        element={
          <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
            <ChatPage />
          </ProtectedRoute>
        }
      />

      {/* Common Protected Routes */}
      <Route
        path="/inspo"
        element={
          <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
            <Inspiration />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stats"
        element={
          <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
            <Statistiques />
          </ProtectedRoute>
        }
      />
      
      {/* Catch-all Route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <ToastContainer 
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
