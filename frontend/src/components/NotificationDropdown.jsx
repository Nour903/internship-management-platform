// NotificationDropdown.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiBell } from "react-icons/fi";
import { useAuth } from "../contexts/AuthContext";

const NotificationDropdown = ({
  setActiveChat,
  setShowChat,
  setIsChatMinimized
}) => {
  const { role, token } = useAuth(); // Get role and token once at the top level
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [show, setShow] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`${API_URL}/api/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      // Dev logs
      console.log("Fetched notif data:", data);

      const notifs = data.notifications || data; // handle both cases
      setNotifications(notifs);
      setHasUnread(notifs.some(n => !n.read));
    } catch (err) {
      console.error("Notif fetch failed:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch(`${API_URL}/api/notifications/mark-all-read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications(notifs => notifs.map(n => ({ ...n, read: true })));
      setHasUnread(false);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const handleClick = async (notif) => {
    try {
      console.log('Current user role:', role); // Now using the role from the top level
      console.log('Notification data:', notif);

      // Mark as read if unread
      if (!notif.read) {
        await fetch(`${API_URL}/api/notifications/${notif._id}/read`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        });
        setNotifications(prev => 
          prev.map(n => n._id === notif._id ? {...n, read: true} : n)
        );
      }

      setShow(false);

      // Handle message notifications
      if (notif.type === 'message') {
        const internshipId = notif.actionUrl?.query?.internship;
        
        // Use role from component scope
        if (role && ['admin', 'supervisor'].includes(role)) {
          if (internshipId) {
            console.log('Admin/Supervisor - Opening chat for internship:', internshipId);
            // Use window.location for guaranteed navigation
            window.location.href = `/chat?internship=${internshipId}`;
            return;
          }
        }
        
        // For interns (existing behavior)
        const chatType = notif.senderType === 'admin' ? 'admin' : 'supervisor';
        setActiveChat(chatType);
        setShowChat(true);
        setIsChatMinimized(false);
        return;
      }

      // Handle document review notifications
      if (notif.type === 'document_review') {
        setShow(false);
        const reviewsSection = document.getElementById('reviews-section');
        if (reviewsSection) {
          reviewsSection.classList.add('highlight-section');
          reviewsSection.scrollIntoView({ behavior: 'smooth' });
          setTimeout(() => {
            reviewsSection.classList.remove('highlight-section');
          }, 3000);
        }
        return;
      }

      // Handle document upload notifications
      const actionUrlParts = notif.actionUrl?.split('/');
      const internshipId = actionUrlParts?.length >= 3 ? actionUrlParts[2] : null;

      if (internshipId) {
        navigate(`/internships/${internshipId}`);
      } else if (notif.actionUrl) {
        navigate(notif.actionUrl);
      }

    } catch (err) {
      console.error("Notification click error:", err);
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  useEffect(() => {
    if (token) fetchNotifications();
  }, [token]);

  return (
    <div className="relative">
      <button
        className="p-2 rounded-full hover:bg-gray-100 relative"
        onClick={() => setShow(!show)}
      >
        <FiBell className="h-5 w-5 text-gray-600" />
        {hasUnread && (
          <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full" />
        )}
      </button>

      {show && (
        <div className="absolute right-0 mt-2 w-80 bg-white border rounded-lg shadow-lg z-50 max-h-[400px] overflow-y-auto">
          <div className="px-4 py-2 border-b flex justify-between items-center">
            <span className="font-semibold text-gray-800">Notifications</span>
            <button
              onClick={markAllAsRead}
              className="text-sm text-blue-600 hover:underline"
            >
              Marquer tout comme lu
            </button>
          </div>
          {notifications.length > 0 ? (
            notifications.map((notif) => (
              <div
                key={notif._id}
                onClick={() => handleClick(notif)}
                className={`px-4 py-3 text-sm cursor-pointer hover:bg-gray-50 ${
                  !notif.read ? "bg-blue-50" : ""
                }`}
              >
                <div className="flex justify-between">
                  <span className="font-medium font-semibold text-blue-600">{notif.title}</span>
                  {!notif.read && (
                    <span className="h-2 w-2 bg-blue-500 rounded-full mt-1" />
                  )}
                </div>
                <p className="text-gray-600">{notif.message}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {formatDate(notif.createdAt)}
                </p>
              </div>
            ))
          ) : (
            <div className="p-4 text-center text-gray-500">
              Aucune notification.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;