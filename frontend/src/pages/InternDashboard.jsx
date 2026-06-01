import { useEffect, useState } from 'react';
import { FiCheckCircle,FiFileText, FiCheck,FiStar, FiUser, FiUpload, FiLink, FiPlus, FiSend, FiTrash2, FiInfo, FiClock } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import NotificationDropdown from "../components/NotificationDropdown";
import ChatComponent from '../components/ChatComponent';

const InternDashboard = () => {
  const [showChat, setShowChat] = useState(false);
  const [activeChat, setActiveChat] = useState('supervisor');
  const [isChatMinimized, setIsChatMinimized] = useState(false);
  const { token, logout } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [internData, setInternData] = useState(null);
  const [hasInternship, setHasInternship] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [hasVerifiedAccess, setHasVerifiedAccess] = useState(false);
  const [supervisorAvailability, setSupervisorAvailability] = useState(''); 
  const [supervisorMessages, setSupervisorMessages] = useState([]);
  const [adminMessages, setAdminMessages] = useState([]);
  const [adminId, setAdminId] = useState(null);
  const [daysData, setDaysData] = useState({
    completed: 0,
    total: 0,
    left: 0,
  });
  const [tasks, setTasks] = useState([]);
  const [progress, setProgress] = useState(0);
  const LogoutIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>);
  const [ressources, setRessources] = useState({
    links: [],
    documents: []
  });

  useEffect(() => {
    const fetchAdminId = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/users/admins', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (response.ok) {
          const admins = await response.json();
          if (admins.length > 0) {
            setAdminId(admins[0]._id);
          }
        }
      } catch (error) {
        console.error('Error fetching admin ID:', error);
      }
    };
  
    fetchAdminId();
  }, [token]);
  
  // Fetch messages for both chats
  
const fetchAllMessages = async () => {
  try {
    const response = await fetch(
      `http://localhost:5000/api/messages/intern?internship=${internData.internship._id}`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );

    if (!response.ok) throw new Error('Failed to fetch messages');
    
    const allMessages = await response.json();

    // Separate into conversations
    const supervisorConv = allMessages.filter(msg => 
      (msg.sender._id === internData.internship.supervisor._id || msg.recipient === internData.internship.supervisor._id)
    );
    
    const adminConv = adminId ? allMessages.filter(msg =>
      (msg.sender._id === adminId || msg.recipient === adminId)
    ) : [];
    

    setSupervisorMessages(supervisorConv);
    setAdminMessages(adminConv);
    
  } catch (error) {
    console.error('Message fetch error:', error);
  }
};

useEffect(() => {
  if (internData?.internship?._id) {
    fetchAllMessages();
  }
}, [internData?.internship?._id, token, adminId]);


  useEffect(() => {
    const fetchInternData = async () => {
      try {
        // First verify token is still valid
        const tokenCheck = await fetch('/api/auth/verify-token', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (!tokenCheck.ok) {
          throw new Error('Token invalid');
        }
        
        // Verify access
        const verifyResponse = await fetch('http://localhost:5000/api/internships/check-access', {
          method: 'GET',
          headers: { 
            Authorization: `Bearer ${token}`
          }
        });
  
        const verifyData = await verifyResponse.json();
        
        if (!verifyResponse.ok) {
          throw new Error(verifyData.message || 'Access verification failed');
        }
  
        // Load intern data
        const response = await fetch('http://localhost:5000/api/interns/me', {
          method: 'GET',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          credentials: 'include'
        });
  
        const responseData = await response.json();
        
        if (!response.ok) {
          throw new Error(responseData.error || 'Failed to load intern data');
        }
  
        // Process the data
        const formatDate = (date) => new Date(date).toLocaleDateString('fr-FR', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        });
  
        if (!responseData.internship) {
          setHasInternship(false);
          setError('Aucun stage attribué pour le moment');
          return;
        }
  
        // Validate dates
        const { start, end } = responseData.internship.duration || {};
        if (!start || !end) {
          throw new Error('Les dates du stage ne sont pas définies');
        }
  
        const startDate = new Date(start);
        const endDate = new Date(end);
        const today = new Date();
  
        if (isNaN(startDate.getTime())) throw new Error('Date de début invalide');
        if (isNaN(endDate.getTime())) throw new Error('Date de fin invalide');
        if (startDate >= endDate) throw new Error('Les dates du stage sont incohérentes');
  
        // Calculate days
        const totalDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
        const daysCompleted = Math.max(0, Math.ceil((today - startDate) / (1000 * 60 * 60 * 24)));
        const daysLeft = Math.max(0, totalDays - daysCompleted);
  
        // Prepare tasks
        const checklist = responseData.internship.checklist || [];
        const mappedTasks = checklist.map((task, index) => ({
          id: index + 1,
          title: task,
          completed: responseData.internship.completedTasks?.includes(index + 1) || false,
          deadline: endDate.toLocaleDateString('fr-FR')
        }));
  
        // Update state
        setInternData({
          ...responseData,
          internship: {
            ...responseData.internship,
            _id: responseData.internship._id,
            duration: {
              start: formatDate(start),
              end: formatDate(end)
            },
            progress: responseData.internship.progress || 0,
            completedTasks: responseData.internship.completedTasks || [],
            uploadedDocuments: responseData.internship.uploadedDocuments || []
          }
        });
        
        setProgress(responseData.internship.progress || 0);
        setUploadedFiles(responseData.internship.uploadedDocuments || []);
        setTasks(mappedTasks);
        setDaysData({ completed: daysCompleted, total: totalDays, left: daysLeft });
        setHasInternship(true);
        setHasVerifiedAccess(true);
  
      } catch (error) {
        console.error('Dashboard error:', error);
        setError(error.message);
        
        if (error.message.includes('Token')) {
          window.location.href = '/login';
        } else {
          setError(error.message);
        }
        return;
      } finally {
        setIsLoading(false);
      }
    };
  
    fetchInternData();
  }, [token]);

  useEffect(() => {
    if (!socket) return;
  
    // Listen for notification events
    socket.on('document-uploaded', (notification) => {
      console.log('Received notification:', notification);
      
    });
  
    return () => {
      socket.off('document-uploaded');
    };
  }, [socket]);

  useEffect(() => {
    if (!internData?.internship?.supervisor?._id || !internData?.internship?.domain) return;
  
    const chargerRessources = async () => {
      try {
        const domain = encodeURIComponent(internData.internship.domain);
        const supervisorId = internData.internship.supervisor._id;
        
        const response = await fetch(
          `http://localhost:5000/api/resources/by-domain-and-supervisor/${domain}?supervisorId=${supervisorId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
  
        const data = await response.json();
  
        setRessources({
          links: data.links || [],
          documents: data.documents || []
        });
      } catch (error) {
        console.error("Failed to load resources:", error);
        setRessources({
          links: [],
          documents: []
        });
      }
    };
  
    chargerRessources();
  }, [internData, token]);

  useEffect(() => {
    if (!internData?.internship?.supervisor?._id) return;
  
    const fetchSupervisorAvailability = async () => {
      try {
        const response = await fetch(
          `http://localhost:5000/api/availability/by-supervisor/${internData.internship.supervisor._id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );
  
        if (!response.ok) {
          throw new Error('Failed to fetch supervisor availability');
        }
  
        const data = await response.json();
        setSupervisorAvailability(data.summaryText || 'Disponibilité non définie');
      } catch (error) {
        console.error('Error fetching supervisor availability:', error);
        setSupervisorAvailability('Disponibilité non disponible');
      }
    };
  
    fetchSupervisorAvailability();
  }, [internData, token]);

  const toggleTask = async (id) => {
    const updatedTasks = tasks.map(task => 
      task.id === id ? { ...task, completed: !task.completed } : task
    );
    setTasks(updatedTasks);
    const newProgress = Math.round((updatedTasks.filter(t => t.completed).length / updatedTasks.length * 100));
    setProgress(newProgress);

    const completedTasks = updatedTasks.filter(t => t.completed).map(t => t.id);
    if (!internData?.internship?._id) {
      console.error('Internship ID is undefined');
      return;
    }

    try {
      const response = await fetch(`http://localhost:5000/api/internships/${internData.internship._id}/progress`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ progress: newProgress, completedTasks })
      });
  
      if (!response.ok) {
        throw new Error('Failed to update progress');
      }
    } catch (error) {
      console.error('Error updating progress:', error);
      setProgress((prevProgress) => prevProgress);
      setTasks((prevTasks) => prevTasks);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files).map(file => ({
      name: file.name,
      size: `${(file.size / 1024).toFixed(2)} KB`,
      date: new Date().toLocaleDateString('fr-FR'),
      file // store the actual File object
    }));
    
    setUploadedFiles(prev => [...prev, ...files]);
    e.target.value = ''; // reset file input
  };

  const handleSubmitWork = async () => {
    if (!internData?.internship?._id) {
      console.error('No internship ID available');
      return;
    }
  
    if (uploadedFiles.length === 0) {
      alert('Veuillez ajouter des fichiers avant de rendre votre travail');
      return;
    }
  
    try {
      const originalFiles = [...uploadedFiles];
      setUploadedFiles(prev => prev.map(f => ({ ...f, isUploading: true })));
      
      const formData = new FormData();
      const newFiles = uploadedFiles.filter(file => file.file && !file._id);
      newFiles.forEach(file => {
        formData.append('files', file.file);
      });
  
      const response = await fetch(
        `http://localhost:5000/api/internships/${internData.internship._id}/documents`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );
  
      if (!response.ok) {
        throw new Error('Échec de l\'envoi des documents');
      }
  
      const result = await response.json();
      
      // Merge existing uploaded files with newly uploaded ones
      const updatedFiles = [
        ...originalFiles.filter(f => f._id), // Keep already uploaded files
        ...result.map(file => ({
          name: file.name,
          url: file.url,
          size: file.size,
          date: new Date().toLocaleDateString('fr-FR'),
          _id: file._id,
          isUploaded: true
        }))
      ];
  
      setUploadedFiles(updatedFiles);
      alert('Votre travail a été rendu avec succès !');
  
    } catch (error) {
      console.error('Error submitting work:', error);
      alert(`Erreur: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteFile = async (identifier) => {
    try {
      // For files that exist in the database (have _id)
      if (identifier.startsWith('uploaded_')) {
        const fileId = identifier.replace('uploaded_', '');
        const response = await fetch(`http://localhost:5000/api/internships/${internData.internship._id}/documents/${fileId}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
  
        if (!response.ok) {
          throw new Error('Failed to delete file');
        }
      }
  
      // Update state to remove the file
      setUploadedFiles((prevFiles) => 
        prevFiles.filter((file) => 
          file._id ? `uploaded_${file._id}` !== identifier : file.name !== identifier
        )
      );
    } catch (error) {
      console.error('Error deleting file:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 p-6 flex items-center justify-center">
        <div className="animate-pulse text-gray-500">Chargement du tableau de bord...</div>
      </div>
    );
  }
  if (!hasVerifiedAccess && !error) {
    return (
      <div className="min-h-screen bg-gray-100 p-6 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Accès non vérifié</h2>
          <p className="text-gray-600">
            Veuillez vérifier votre accès avant de continuer.
          </p>
          <button
            onClick={() => window.location.href = '/verify-access'}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Vérifier l'accès
          </button>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 p-6 flex items-center justify-center">
        <div className="text-red-500 text-center">
          <p>Erreur: {error}</p>
          {error.includes('Access verification') && (
            <button
              onClick={() => window.location.href = '/verify-access'}
              className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Vérifier l'accès
            </button>
          )}
          <p className="mt-4 text-sm">Veuillez rafraîchir la page ou contacter votre encadrant.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Rafraîchir la page
          </button>
        </div>
      </div>
    );
  }

  if (!hasInternship) {
    return (
      <div className="min-h-screen bg-gray-100 p-6 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Aucun stage attribué</h2>
          <p className="text-gray-600">
            Vous n'avez pas encore été assigné à un stage. Veuillez contacter votre administrateur.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Header */}
        <div className="lg:col-span-12 bg-gradient-to-r from-blue-500 to-blue-100 rounded-xl shadow-lg p-6 text-white">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold mb-1">
              Bonjour, {internData?.internship?.type === 'individual' 
                ? internData?.internship?.interns?.[0]?.name 
                : `${internData?.internship?.interns?.[0]?.name} & ${internData?.internship?.interns?.[1]?.name}` 
                || 'Stagiaire'}
            </h1>
              <div className="mt-1">
                <h2 className="text-lg font-medium">
                  {internData?.internship?.subject || 'Sujet de stage non défini'}
                </h2>
                <p className="text-sm text-blue-100">
                  {internData?.internship?.domain || 'Domaine non spécifié'}
                </p>
              </div>
              <div className="text-sm text-blue-100 mt-1">
                {internData?.internship?.duration?.start && (
                  <>
                    Du {internData.internship.duration.start} au {internData.internship.duration.end}
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4 mt-3 lg:mt-0">
              <div className="text-center bg-white/40 p-3 rounded-lg">
                <div className="text-xl font-bold text-blue-700">{daysData.left}</div>
                <div className="text-xs font-medium text-blue-800">Jours restants</div>
              </div>
              <div className="text-center bg-white/40 p-3 rounded-lg">
                <div className="text-xl font-bold text-blue-700">{progress}%</div>
                <div className="text-xs font-medium text-blue-800">Progression</div>
              </div>
              <div className="flex items-center gap-2">
                <NotificationDropdown
                  setActiveChat={setActiveChat} 
                  setShowChat={setShowChat}
                  setIsChatMinimized={setIsChatMinimized}
                />
                <button
                  onClick={() => {
                    logout();
                    window.location.href = '/login';
                  }}
                  className="mt-auto flex items-center justify-center py-2 px-4 rounded-lg bg-blue-400 hover:bg-blue-300 hover:cursor-pointer text-white hover:text-black transition-colors"
                >
                  <LogoutIcon className="mr-z" />
                  Déconnexion
                </button>
              </div>
            </div>
          </div>
        </div>
  
        {/* Main Content */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Tasks and Documents Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tasks Card */}
            <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FiCheckCircle className="text-blue-500 text-xl" />
                  <h2 className="text-lg font-semibold">Tâches du stage</h2>
                </div>
                <span className="text-xs font-medium text-gray-500">
                  {tasks.filter(t => t.completed).length}/{tasks.length} complétées
                </span>
              </div>
              <div className="p-4 h-[300px] overflow-y-auto">
                <div className="space-y-3">
                  {tasks.map(task => (
                    <div 
                      key={task.id} 
                      className={`p-3 rounded-lg border transition-all ${task.completed ? 'border-green-100 bg-green-50' : 'border-gray-100 hover:bg-gray-50'}`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleTask(task.id)}
                          className={`mt-0.5 flex-shrink-0 h-5 w-5 rounded border flex items-center justify-center transition-colors ${task.completed ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 hover:border-blue-500'}`}
                        >
                          {task.completed && <FiCheck className="text-xs" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium ${task.completed ? 'text-gray-500 line-through' : 'text-gray-800'}`}>
                            {task.title}
                          </p>
                          {task.deadline && (
                            <div className="flex items-center text-xs text-gray-500 mt-1">
                              <FiClock className="mr-1.5 flex-shrink-0" />
                              <span>Échéance: {task.deadline}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
  
            {/* Documents Card */}
            <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FiUpload className="text-blue-500 text-xl" />
                    <h2 className="text-lg font-semibold">Mes documents</h2>
                  </div>
                  <div className="flex gap-2">
                    <label className="px-3 py-1.5 bg-white text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-all text-xs font-medium cursor-pointer flex items-center gap-1 shadow-sm">
                      <FiPlus className="text-blue-600" />
                      <span>Ajouter</span>
                      <input type="file" multiple onChange={handleFileUpload} className="hidden" />
                    </label>
                    <button
                      onClick={handleSubmitWork}
                      disabled={isLoading}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1 shadow-sm ${
                        isLoading 
                          ? 'bg-green-400 text-white' 
                          : 'bg-green-600 text-white hover:bg-green-700'
                      }`}
                    >
                      {isLoading ? (
                        <>
                          <svg className="animate-spin h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span>Envoi...</span>
                        </>
                      ) : (
                        <>
                          <FiSend className="text-white" />
                          <span>Rendre</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="p-4 h-[300px] overflow-y-auto">
                {uploadedFiles.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <FiFileText className="text-4xl mb-3" />
                    <p className="text-gray-500 mb-1">Aucun document ajouté</p>
                    <p className="text-xs text-gray-400 text-center">
                      Cliquez sur "Ajouter" pour téléverser vos fichiers
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {uploadedFiles.map((file, index) => (
                      <div 
                        key={index} 
                        className="group flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-blue-100 hover:bg-blue-50 transition-colors"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="p-2 bg-blue-50 rounded-lg text-blue-500">
                            <FiFileText />
                          </div>
                          <div className="min-w-0">
                            <a
                              href={file.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium text-gray-800 hover:text-blue-600 truncate block hover:underline"
                            >
                              {file.name}
                            </a>
                            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                              <span>{file.date}</span>
                              <span>•</span>
                              <span>{file.size}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteFile(file._id ? `uploaded_${file._id}` : file.name)}
                          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-colors p-1"
                          title="Supprimer"
                        >
                          <FiTrash2 className="text-sm" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {uploadedFiles.length > 0 && (
                <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-600 flex justify-between items-center">
                  <div className="flex items-center gap-1">
                    <FiInfo className="text-gray-400" />
                    <span>{uploadedFiles.length} document{uploadedFiles.length > 1 ? 's' : ''}</span>
                  </div>
                  <div className="flex items-center gap-1 text-red-500 font-medium">
                    <FiClock className="text-red-400" />
                    <span>Date limite: {internData?.internship?.duration?.end || 'non définie'}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
  
          {/* Progress and Reviews Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Progress Card */}
            <div className="bg-white rounded-xl shadow-md border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Progression globale</h3>
                <span className="text-green-500 font-semibold">{progress}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-3 mb-3">
                <div 
                  className="bg-gradient-to-r from-green-400 to-green-600 h-3 rounded-full transition-all duration-500" 
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-2 bg-blue-50 rounded-lg">
                  <div className="text-xl font-bold text-blue-600">{daysData.completed}</div>
                  <div className="text-xs text-gray-500">Jours passés</div>
                </div>
                <div className="p-2 bg-green-50 rounded-lg">
                  <div className="text-xl font-bold text-green-600">{daysData.left}</div>
                  <div className="text-xs text-gray-500">Jours restants</div>
                </div>
                <div className="p-2 bg-purple-50 rounded-lg">
                  <div className="text-xl font-bold text-purple-600">{daysData.total}</div>
                  <div className="text-xs text-gray-500">Total jours</div>
                </div>
              </div>
            </div>
  
{/* Reviews Card */}
<div id="reviews-section" className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
  <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
    <div className="flex items-center gap-3">
      <FiStar className="text-yellow-500 text-xl" />
      <h2 className="text-lg font-semibold">Mes évaluations</h2>
    </div>
    <span className="text-xs font-medium text-gray-500">
      {uploadedFiles.filter(f => f.ratings?.length > 0).length} évaluation(s)
    </span>
  </div>
  <div className="p-4 h-[300px] overflow-y-auto">
    <div className="space-y-3">
      {uploadedFiles.filter(f => f.ratings?.length > 0).map(file => (
        <div 
          key={file._id} 
          className="p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-all"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex-shrink-0 h-5 w-5 flex items-center justify-center">
              <FiFileText className="text-gray-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm font-medium text-gray-800 truncate">
                  {file.name}
                </p>
                <div className="flex items-center gap-1 ml-2">
                  {[...Array(5)].map((_, i) => (
                    <FiStar 
                      key={i} 
                      className={`text-xs ${i < file.ratings[0].value ? 'text-yellow-400 fill-current' : 'text-gray-300'}`}
                    />
                  ))}
                </div>
              </div>
              
              {file.ratings[0].comment && (
                <p className="text-xs text-gray-600 italic mb-1">"{file.ratings[0].comment}"</p>
              )}
              
              <div className="flex items-center text-xs text-gray-500">
                <FiClock className="mr-1.5 flex-shrink-0" />
                <span>Évalué le {new Date(file.ratings[0].ratedAt).toLocaleDateString('fr-FR')}</span>
              </div>
            </div>
          </div>
        </div>
      ))}
      
      {uploadedFiles.filter(f => f.ratings?.length > 0).length === 0 && (
        <div className="text-center py-8 text-gray-400">
          <FiInfo className="mx-auto text-xl mb-2" />
          <p className="text-sm">Aucune évaluation reçue</p>
        </div>
      )}
    </div>
  </div>
</div>
          </div>
        </div>
  
        {/* Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          {/* Supervisor Card */}
          <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <FiUser className="text-blue-500 text-xl" />
                <h2 className="text-lg font-semibold">Mon encadrant</h2>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                  {internData?.internship?.supervisor?.name?.charAt(0) || 'E'}
                </div>
                <div>
                  <p className="font-medium text-gray-800">
                    {internData?.internship?.supervisor?.name || 'Encadrant non attribué'}
                  </p>
                  <p className="text-sm text-gray-600">
                    {internData?.internship?.supervisor?.email || 'Email non disponible'}
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="flex items-center gap-2 text-sm">
                    <FiClock className="text-blue-500 flex-shrink-0" />
                    <span className="font-medium">Disponibilité:</span>
                    <span>{supervisorAvailability}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
  
          {/* Resources Card */}
          <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <FiFileText className="text-blue-500 text-xl" />
                <h2 className="text-lg font-semibold">Ressources utiles</h2>
              </div>
            </div>
            <div className="p-6">
              {ressources.links.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-700 mb-3 uppercase tracking-wider">Liens</h3>
                  <div className="space-y-2">
                    {ressources.links.map((lien, index) => (
                      <a
                        key={index}
                        href={lien.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 hover:underline p-2 hover:bg-blue-50 rounded transition-colors"
                      >
                        <FiLink className="flex-shrink-0" />
                        <span className="truncate">{lien.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
  
              {ressources.documents.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-3 uppercase tracking-wider">Documents</h3>
                  <div className="space-y-2">
                    {ressources.documents.map((doc, index) => (
                      <a
                        key={index}
                        href={`http://localhost:5000/${doc.filePath}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 hover:underline p-2 hover:bg-blue-50 rounded transition-colors"
                      >
                        <FiFileText className="flex-shrink-0" />
                        <span className="truncate">{doc.name}</span>
                        <span className="text-xs text-gray-500 ml-auto">({doc.size})</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
  
              {ressources.links.length === 0 && ressources.documents.length === 0 && (
                <div className="text-center py-4 text-gray-400">
                  <FiInfo className="mx-auto text-xl mb-2" />
                  <p className="text-sm">Aucune ressource disponible</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <ChatComponent
  token={token}
  internData={internData}
  adminId={adminId}
  supervisorMessages={supervisorMessages}
  adminMessages={adminMessages}
  setSupervisorMessages={setSupervisorMessages}
  setAdminMessages={setAdminMessages}
  showChat={showChat}
  setShowChat={setShowChat}
  activeChat={activeChat}
  setActiveChat={setActiveChat}
  isChatMinimized={isChatMinimized}
  setIsChatMinimized={setIsChatMinimized}
/>
    </div>
  );
};

export default InternDashboard;