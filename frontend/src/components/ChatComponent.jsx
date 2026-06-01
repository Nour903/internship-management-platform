import { useState, useEffect, useRef } from 'react';
import { FiMessageSquare, FiX, FiSend, FiTrash2 } from 'react-icons/fi';
import { useSocket } from '../contexts/SocketContext';

const ChatComponent = ({
  token,
  internData,
  adminId,
  supervisorMessages,
  adminMessages,
  setSupervisorMessages,
  setAdminMessages,
  showChat,
  setShowChat,
  activeChat,
  setActiveChat,
  isChatMinimized,
  setIsChatMinimized
}) => {
  const [newMessage, setNewMessage] = useState('');
  const [error, setError] = useState(null);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const socket = useSocket();

  // Scroll to bottom whenever messages change or active chat changes
  useEffect(() => {
    scrollToBottom();
  }, [supervisorMessages, adminMessages, activeChat, showChat]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!socket || !internData?.internship?._id) return;

    const handleNewMessage = (message) => {
      console.log('Received new-message event:', message);
      if (message.internship === internData.internship._id) {
        if (message.recipientType === 'supervisor' || 
            (message.sender._id === internData.internship.supervisor._id && !message.recipientType)) {
          setSupervisorMessages(prev => [...prev, { ...message, isFromCurrentUser: message.sender._id === internData.user._id }]);
        } else if (message.recipientType === 'admin' || 
                  (message.sender._id === adminId && !message.recipientType)) {
          setAdminMessages(prev => [...prev, { ...message, isFromCurrentUser: message.sender._id === internData.user._id }]);
        }
      }
    };

    const handleMessageDeleted = ({ _id }) => {
      console.log('Received message-deleted event:', _id);
      setSupervisorMessages(prev => prev.filter(msg => msg._id !== _id));
      setAdminMessages(prev => prev.filter(msg => msg._id !== _id));
    };

    socket.on('new-message', handleNewMessage);
    socket.on('message-deleted', handleMessageDeleted);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('message-deleted', handleMessageDeleted);
    };
  }, [socket, internData, adminId, setSupervisorMessages, setAdminMessages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (!newMessage.trim() || !internData?.internship?._id) {
      setError('Veuillez entrer un message et sélectionner un stage');
      return;
    }

    try {
      setError(null);
      const response = await fetch('http://localhost:5000/api/messages/intern', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          text: newMessage,
          internship: internData.internship._id,
          recipientType: activeChat
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Échec de l\'envoi du message');
      }

      const data = await response.json();
      if (activeChat === 'supervisor') {
        setSupervisorMessages(prev => [...prev, data]);
      } else {
        setAdminMessages(prev => [...prev, data]);
      }
      setNewMessage('');
      
      // Scroll to bottom after sending
      setTimeout(() => {
        scrollToBottom();
      }, 100);
      
    } catch (error) {
      console.error('Error sending message:', error);
      setError(`Erreur: ${error.message}`);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (deletingMessageId) return; // Prevent double clicks
    setDeletingMessageId(messageId);
    console.log('Attempting to delete message:', messageId);

    // Optimistically remove the message from UI
    const deletedMessage = (activeChat === 'supervisor' ? supervisorMessages : adminMessages).find(msg => msg._id === messageId);
    if (activeChat === 'supervisor') {
      setSupervisorMessages(prev => prev.filter(msg => msg._id !== messageId));
    } else {
      setAdminMessages(prev => prev.filter(msg => msg._id !== messageId));
    }

    try {
      const response = await fetch(`http://localhost:5000/api/messages/intern/${messageId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Échec de la suppression du message');
      }

      console.log('Delete successful:', messageId);
    } catch (error) {
      console.error('Error deleting message:', error);
      // Roll back optimistic update
      if (deletedMessage) {
        if (activeChat === 'supervisor') {
          setSupervisorMessages(prev => [...prev, deletedMessage].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
        } else {
          setAdminMessages(prev => [...prev, deletedMessage].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
        }
      }
      setError(`Erreur: ${error.message}`);
    } finally {
      setDeletingMessageId(null);
    }
  };

  return (
    <>
      {/* Chat Toggle Button */}
      <button
        onClick={() => {
          setShowChat(!showChat);
          setIsChatMinimized(false);
        }}
        className="fixed right-6 bottom-6 w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xl flex items-center justify-center transition-all duration-300 z-50"
      >
        {showChat ? <FiX size={24} /> : <FiMessageSquare size={24} />}
      </button>

      {/* Chat Window */}
      {showChat && (
        <div className={`fixed right-25 bottom-0 w-96 bg-white rounded-lg shadow-2xl border border-gray-200 flex flex-col transition-all duration-300 ${isChatMinimized ? 'h-12' : 'h-[28rem]'}`}>
          {/* Chat Header */}
          <div 
            className="bg-blue-600 text-white px-4 py-3 rounded-t-lg flex justify-between items-center cursor-pointer"
            onClick={() => setIsChatMinimized(!isChatMinimized)}
          >
            <div className="flex items-center space-x-2">
              <FiMessageSquare className="text-xl" />
              <span className="font-semibold text-lg">Messagerie</span>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setShowChat(false);
              }}
              className="text-white hover:text-gray-200 transition-colors"
            >
              <FiX className="text-xl" />
            </button>
          </div>
          
          {!isChatMinimized && (
            <>
              {/* Chat Selection Tabs */}
              <div className="flex border-b border-gray-200 bg-gray-50">
                <button
                  onClick={() => setActiveChat('supervisor')}
                  className={`flex-1 py-3 text-sm font-medium transition-all duration-200 ${
                    activeChat === 'supervisor' 
                      ? 'bg-blue-100 text-blue-700 border-b-2 border-blue-600' 
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  Encadrant
                </button>
                <button
                  onClick={() => setActiveChat('admin')}
                  className={`flex-1 py-3 text-sm font-medium transition-all duration-200 ${
                    activeChat === 'admin' 
                      ? 'bg-blue-100 text-blue-700 border-b-2 border-blue-600' 
                      : 'text-gray-600 hover:bg-gray-100'
                  } ${!adminId ? 'opacity-50 cursor-not-allowed' : ''}`}
                  disabled={!adminId}
                >
                  Administrateur
                </button>
              </div>

              {/* Messages Area */}
              <div
                ref={messagesContainerRef}
                className="flex-1 p-4 overflow-y-auto bg-gray-50"
              >
                {(activeChat === 'supervisor' ? supervisorMessages : adminMessages).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-gray-500 text-sm">
                    Aucun message pour le moment
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(activeChat === 'supervisor' ? supervisorMessages : adminMessages).map((message, index) => {
                      if (!message || !message.sender) return null;

                      const isCurrentUser = message.isFromCurrentUser || message.sender._id === internData?.user?._id;
                      const senderName = isCurrentUser ? 'Moi' : message.sender.name || 'Inconnu';
                      const messageTime = message.createdAt 
                        ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '';

                      return (
                        <div 
                          key={message._id || index} 
                          className={`flex group ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
                        >
                          <div 
                            className={`relative max-w-xs p-3 rounded-lg shadow-sm transition-all duration-200 ${
                              isCurrentUser 
                                ? 'bg-blue-500 text-white rounded-br-none' 
                                : 'bg-white text-gray-800 rounded-bl-none border border-gray-200'
                            }`}
                          >
                            {!isCurrentUser && (
                              <div className="text-xs font-semibold text-gray-600 mb-1">
                                {senderName}
                              </div>
                            )}
                            <div className="text-sm">{message.text || ''}</div>
                            <div className={`text-xs mt-1 ${isCurrentUser ? 'text-blue-100' : 'text-gray-500'}`}>
                              {messageTime}
                            </div>
                            {isCurrentUser && (
                              <button
                                onClick={() => handleDeleteMessage(message._id)}
                                disabled={deletingMessageId === message._id}
                                className={`absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full hidden group-hover:block hover:bg-red-600 transition-colors ${
                                  deletingMessageId === message._id ? 'opacity-50 cursor-not-allowed' : ''
                                }`}
                                title="Supprimer le message"
                              >
                                <FiTrash2 className="text-sm" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>
              
              {/* Message Input */}
              <div className="border-t border-gray-200 p-3 bg-white">
                {error && <p className="text-red-500 text-xs mb-2">{error}</p>}
                <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={`Envoyer un message à ${activeChat === 'supervisor' ? 'votre encadrant' : 'l\'administrateur'}...`}
                    className="flex-1 border border-gray-300 rounded-l-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm transition-all duration-200 disabled:bg-gray-100"
                    disabled={activeChat === 'admin' && !adminId}
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim() || (activeChat === 'admin' && !adminId) || deletingMessageId}
                    className="bg-blue-600 text-white px-4 py-2 rounded-r-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    <FiSend className="text-lg" />
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};

export default ChatComponent;