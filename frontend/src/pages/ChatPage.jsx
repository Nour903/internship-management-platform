import React, { useState, useEffect, useRef } from 'react';
import { FiSend, FiMessageSquare, FiSearch, FiUsers, FiTrash2 } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Sidebar from '../components/Sidebar';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../contexts/SocketContext';

const ChatPage = () => {
  const socket = useSocket();
  const { token, isAuthenticated, isInitializing, role, user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [activeChat, setActiveChat] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [internships, setInternships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  const debugResponse = async (response) => {
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      console.error('Non-JSON response:', text);
      throw new Error(`Server returned: ${text.substring(0, 100)}...`);
    }
  };

  useEffect(() => {
    console.log('User from AuthContext:', user);
  }, [user]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const internshipId = params.get('internship');
      if (internshipId && internshipId !== activeChat) {
        setActiveChat(internshipId);
      } else if (!internshipId && activeChat) {
        setActiveChat(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeChat]);

  useEffect(() => {
    if (!socket || !activeChat) return;

    const handleNewMessage = (message) => {
      console.log('Received new-message event:', message);
      if (message.internship === activeChat) {
        setMessages((prev) => [
          ...prev,
          {
            ...message,
            isFromCurrentUser: message.sender._id === user?._id,
            isFromIntern: message.sender.role === 'intern',
          },
        ]);
      }
    };

    const handleMessageDeleted = ({ _id }) => {
      console.log('Received message-deleted event:', _id);
      setMessages((prev) => prev.filter((msg) => msg._id !== _id));
    };

    socket.on('new-message', handleNewMessage);
    socket.on('message-deleted', handleMessageDeleted);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('message-deleted', handleMessageDeleted);
    };
  }, [socket, activeChat, user]);

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, isInitializing, navigate]);

  useEffect(() => {
    if (!token) return;

    const fetchInternships = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch('http://localhost:5000/api/internships', {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });

        const data = await debugResponse(response);

        if (!response.ok) {
          throw new Error(data.message || 'Failed to fetch internships');
        }

        setInternships(data);
      } catch (err) {
        console.error('Error fetching internships:', err);
        setError(err.message || 'Failed to load conversations');
      } finally {
        setLoading(false);
      }
    };

    fetchInternships();
  }, [token]);

  useEffect(() => {
    if (!activeChat || !token) return;

    const fetchMessages = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`http://localhost:5000/api/messages?internship=${activeChat}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });

        const data = await debugResponse(response);

        if (!response.ok) {
          throw new Error(data.message || 'Failed to fetch messages');
        }

        setMessages(data);
      } catch (err) {
        console.error('Error fetching messages:', err);
        setError(err.message || 'Failed to load messages');
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [activeChat, token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) {
      setError('Please enter a message');
      return;
    }

    if (!activeChat) {
      setError('Please select a conversation first');
      return;
    }

    if (!token || !isAuthenticated) {
      setError('Authentication error - please login again');
      navigate('/login');
      return;
    }

    const tempId = Date.now().toString();

    try {
      const currentInternship = internships.find((i) => i._id === activeChat);
      const recipientId = currentInternship?.interns?.[0]?._id;
      const tempMessage = {
        _id: tempId,
        text: newMessage,
        sender: {
          _id: user?._id,
          name: 'You',
          role: role,
        },
        internship: activeChat,
        recipient: recipientId,
        createdAt: new Date(),
        isFromCurrentUser: true,
        isFromIntern: role === 'intern',
      };

      setMessages((prev) => [...prev, tempMessage]);
      setNewMessage('');
      setError(null);

      const response = await fetch('http://localhost:5000/api/messages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          text: newMessage.trim(),
          internship: activeChat,
          recipient: recipientId,
        }),
      });

      const data = await debugResponse(response);

      if (!response.ok) {
        throw new Error(data.message || 'Failed to send message');
      }

      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === tempId
            ? {
                ...data,
                isFromCurrentUser: true,
                isFromIntern: role === 'intern',
              }
            : msg
        )
      );
    } catch (err) {
      console.error('Error sending message:', err);
      setMessages((prev) => prev.filter((msg) => msg._id !== tempId));
      setError(err.message || 'Failed to send message');
      setNewMessage(newMessage);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    console.log('Attempting to delete message:', messageId);
    // Optimistically remove the message from UI
    const deletedMessage = messages.find((msg) => msg._id === messageId);
    setMessages((prev) => prev.filter((msg) => msg._id !== messageId));

    try {
      const response = await fetch(`http://localhost:5000/api/messages/${messageId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      const data = await debugResponse(response);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete message');
      }

      console.log('Delete successful:', data);
    } catch (err) {
      console.error('Error deleting message:', err);
      // Roll back optimistic update
      if (deletedMessage) {
        setMessages((prev) => [...prev, deletedMessage].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
      }
      setError(err.message || 'Failed to delete message');
    }
  };

  useEffect(() => {
    if (!token || !internships.length) return;

    const params = new URLSearchParams(window.location.search);
    const internshipId = params.get('internship');

    if (internshipId) {
      const validInternship = internships.find((i) => i._id === internshipId);
      if (validInternship) {
        setActiveChat(internshipId);
        window.history.replaceState(null, '', `/chat?internship=${internshipId}`);
      }
    }
  }, [token, internships]);

  const participants = internships
    .filter((internship) => internship.interns?.length > 0)
    .map((internship) => ({
      id: internship._id,
      type: internship.type,
      name: internship.type === 'individual'
        ? internship.interns[0]?.name
        : `${internship.interns[0]?.name} & ${internship.interns[1]?.name}`,
      avatar: internship.type === 'individual'
        ? (internship.interns[0]?.name || 'UI').split(' ').map((n) => n[0]).join('').toUpperCase()
        : <FiUsers className="text-gray-500" />,
    }))
    .filter((p) => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const activeParticipant = participants.find((p) => p.id === activeChat);

  if (isInitializing) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-100">
        <div className="animate-pulse text-xl text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  if (loading && !messages.length) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-100">
        <div className="text-center p-8 bg-white rounded-xl shadow-lg max-w-md">
          <h3 className="text-xl font-semibold text-red-800">Error</h3>
          <p className="mt-2 text-red-600">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-6 py-2 bg-red-100 text-red-800 rounded-lg hover:bg-red-200 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-100 font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col ml-64">
        <div className="bg-white shadow-md p-6 border-b border-gray-200">
          <div className="flex items-center">
            <FiMessageSquare className="mr-3 text-2xl text-indigo-600" />
            <h1 className="text-2xl font-semibold text-gray-900">Centre de Messagerie</h1>
          </div>
        </div>
        <div className="flex flex-1 overflow-hidden">
          <div className="flex-1 flex flex-col bg-white">
            {activeParticipant ? (
              <>
                <div className="p-6 border-b border-gray-200 bg-gray-50">
                  <div className="flex items-center">
                    <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center mr-4 text-indigo-600 font-medium">
                      {typeof activeParticipant.avatar === 'string' ? activeParticipant.avatar : activeParticipant.avatar}
                    </div>
                    <div>
                      <p className="font-semibold text-lg text-gray-900">{activeParticipant.name}</p>
                      <p className="text-sm text-gray-600">
                        {activeParticipant.type === 'binome' ? 'Binôme' : 'Stagiaire'}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex-1 p-6 overflow-y-auto bg-gray-50">
                  {messages.map((message) => {
                    const isFromSupervisorOrAdmin = ['supervisor', 'admin'].includes(message.sender.role);

                    return (
                      <div
                        key={message._id}
                        className={`mb-4 flex group ${
                          message.isFromCurrentUser || isFromSupervisorOrAdmin ? 'justify-end' : 'justify-start'
                        } hover:bg-gray-100`}
                      >
                        <div
                          className={`relative max-w-lg p-4 rounded-xl shadow-sm transition-all duration-200 cursor-auto ${
                            message.isFromCurrentUser || isFromSupervisorOrAdmin
                              ? 'bg-indigo-100 text-indigo-900'
                              : 'bg-white text-gray-800'
                          }`}
                        >
                          {console.log(
                            'Message:',
                            message._id,
                            'Sender ID:',
                            message.sender._id,
                            'User ID:',
                            user?._id,
                            'isFromCurrentUser:',
                            message.isFromCurrentUser
                          )}
                          {!message.isFromCurrentUser && (
                            <p className="text-xs font-semibold text-gray-600 mb-1">{message.sender.name}</p>
                          )}
                          <p className="text-sm">{message.text}</p>
                          <p
                            className={`text-xs mt-1 ${
                              message.isFromCurrentUser || isFromSupervisorOrAdmin
                                ? 'text-indigo-700'
                                : 'text-gray-500'
                            }`}
                          >
                            {new Date(message.createdAt).toLocaleTimeString()}
                          </p>
                          {message.isFromCurrentUser && (
                            <button
                              onClick={() => handleDeleteMessage(message._id)}
                              className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full hidden group-hover:block hover:bg-red-600 focus:outline-none cursor-pointer z-10"
                              title="Delete message"
                            >
                              {console.log('Delete button rendered for message:', message._id)}
                              <FiTrash2 className="text-sm" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
                <div className="border-t p-6 bg-white">
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendMessage())}
                      placeholder="Type your message..."
                      className="flex-1 border border-gray-300 rounded-l-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-200"
                    />
                    <button
                      onClick={handleSendMessage}
                      disabled={!newMessage.trim()}
                      className={`px-5 py-3 rounded-r-lg transition-colors duration-200 ${
                        newMessage.trim()
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      }`}
                    >
                      <FiSend className="text-lg" />
                    </button>
                  </div>
                  {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center bg-gray-50">
                <div className="text-center p-8">
                  <FiMessageSquare className="mx-auto text-5xl text-gray-400 mb-4" />
                  <h3 className="text-xl font-semibold text-gray-700">Choisissez une conversation.</h3>
                  <p className="text-gray-600 mt-2">Choisissez un stagiaire ou une équipe pour discuter.</p>
                </div>
              </div>
            )}
          </div>
          <div className="w-80 flex flex-col border-l bg-white shadow-inner">
            <div className="p-6 border-b border-gray-200">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search interns..."
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-200"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="p-4 border-b border-gray-200">
                <h2 className="font-semibold text-gray-700">Conversations ({participants.length})</h2>
              </div>
              <div className="divide-y divide-gray-200">
                {participants.map((participant) => (
                  <button
                    key={participant.id}
                    className={`w-full flex items-center p-4 text-left hover:bg-gray-50 transition-colors duration-200 ${
                      activeChat === participant.id ? 'bg-indigo-50 border-r-4 border-indigo-600' : ''
                    }`}
                    onClick={() => setActiveChat(participant.id)}
                  >
                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center mr-3 text-indigo-600 font-medium">
                      {typeof participant.avatar === 'string' ? participant.avatar : participant.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-semibold text-gray-800">{participant.name}</p>
                      <p className="text-xs text-gray-600 truncate">
                        {participant.type === 'binome' ? 'Binôme' : 'Stagiaire individuel'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;