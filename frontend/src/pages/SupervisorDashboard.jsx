import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import NewAcc from "../components/newAcc";
import Sidebar from "../components/Sidebar";
import NewStage from "../components/NewStage";
import NotificationDropdown from "../components/NotificationDropdown";

// SVG Icons
const PlusIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
  </svg>
);

const SearchIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
    />
  </svg>
);

const SupervisorDashboard = () => {
  const [showChat, setShowChat] = useState(false);
  const [activeChat, setActiveChat] = useState('supervisor');
  const [isChatMinimized, setIsChatMinimized] = useState(false);
  const [internships, setInternships] = useState([]);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const { token } = useAuth();
  const navigate = useNavigate();
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingInternship, setEditingInternship] = useState(null);


  const handleEditInternship = (internship, e) => {
    e.stopPropagation();
    setEditingInternship(internship);
    setIsProjectModalOpen(true);
  };


  useEffect(() => {
    const fetchInternships = async () => {
      try {
        const response = await fetch("http://localhost:5000/api/internships/my-internships", {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          credentials: 'include'  
        });
        
        if (response.status === 403) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Authorization failed');
        }
    
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        setInternships(data);
      } catch (error) {
        console.error('Error fetching internships:', error);
        alert('Failed to load internships: ' + error.message);
        setInternships([]);
      }

    };
    fetchInternships();
  }, [token, refreshKey]);

  const filteredInternships = internships.filter(internship => 
    internship.interns?.some(intern => {
      const searchTerm = search.toLowerCase();
      return (
        intern?.name?.toLowerCase()?.includes(searchTerm) ||
        intern?.universityName?.toLowerCase()?.includes(searchTerm) ||
        intern?.branch?.toLowerCase()?.includes(searchTerm)
      );
    })
  );
  const handleDeleteInternship = async (internshipId) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer ce stage ?")) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5000/api/internships/${internshipId}`, {
        method: "DELETE",
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      // Update local state to remove the deleted internship
      setInternships(prev => prev.filter(i => i._id !== internshipId));
      
    } catch (error) {
      console.error('Delete error:', error);
      alert('Échec de la suppression: ' + error.message);
    }
  };
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 lg:ml-64">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-4 shadow-sm">
        <div className="flex flex-col space-y-3 md:flex-row md:items-center md:justify-between md:space-y-0">
          {/* Title with subtle accent */}
          <div className="flex items-center">
            <h1 className="text-2xl font-semibold text-gray-800">
              Liste des Stagiaires
            </h1>
            <span className="ml-3 hidden md:inline-block h-6 w-px bg-gray-200"></span>
          </div>

          {/* Action buttons with refined spacing */}
          <div className="flex items-center space-x-3">
            {/* Search bar - more compact */}
            <div className="relative w-48 md:w-56">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher..."
                className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-gray-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Notification bell*/}
            <div className="flex items-center">
              <NotificationDropdown 
                setActiveChat={setActiveChat} 
                setShowChat={setShowChat}
                setIsChatMinimized={setIsChatMinimized}
              />
            </div>

            {/* Add button - more elegant */}
            <button
              onClick={() => setIsProjectModalOpen(true)}
              className="flex hover:cursor-pointer items-center px-3 py-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white text-sm font-medium rounded-md shadow-sm transition-all hover:shadow-md"
            > 
              <PlusIcon className="w-4 h-4 mr-2" />
              <span className="whitespace-nowrap">Ajouter Stage</span>
            </button>
                    
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex hover:cursor-pointer items-center px-3 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white text-sm font-medium rounded-md shadow-sm transition-all hover:shadow-md"
            >
              <PlusIcon className="w-4 h-4 mr-2" />
              <span className="whitespace-nowrap">Créer Compte</span>
            </button>
          </div>
        </div>
      </div>

        {/* Table Section */}
        <div className="px-8 py-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-200">
                  <tr>
                    {["N°", "Nom Stagiaire(s)", "Université", "Branche", "Type de Stage", "Période du Stage", "Actions"].map(
                      (header) => (
                        <th
                          key={header}
                          className="px-6 py-4 text-left text-sm font-medium text-gray-700 uppercase tracking-wider"
                        >
                          {header === "Actions" ? "" : header}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredInternships.map((internship, index) => (
                    <tr
                      key={internship._id}
                      className="hover:bg-gray-50 transition-colors cursor-pointer group"
                      onClick={() => navigate(`/internships/${internship._id}`)}
                    >
                      <td className="px-6 py-4 text-sm text-gray-900 font-medium">{index + 1}</td>
                      {/* Name Column */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {internship.interns?.filter(intern => intern).map((intern, i) => (
                          <div key={intern._id || `intern-${index}-${i}`}>
                            {intern.name || 'N/A'}
                          </div>
                        ))}
                        {internship.interns?.length === 0 && 'N/A'}
                      </td>

                      {/* University Column */}
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {internship.interns?.filter(intern => intern).map((intern, i) => (
                          <div key={intern._id || `intern-${index}-${i}`}>
                            {intern.universityName || 'N/A'}
                          </div>
                        ))}
                      </td>

                      {/* Branch Column */}
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {internship.interns?.filter(intern => intern).map((intern, i) => (
                          <div key={intern._id || `intern-${index}-${i}`}>
                            {intern.branch || 'N/A'}
                          </div>
                        ))}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                          {internship.stageType || 'PFE'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {new Date(internship.duration.start).toLocaleDateString()} - {' '}
                        {new Date(internship.duration.end).toLocaleDateString()}
                      </td>
                      {/* Actions Column */}
                      <td className="px-2 py-3 whitespace-nowrap text-middle">
                        <div className="flex space-x-2">
                          <button
                            className="invisible group-hover:visible text-gray-400 hover:text-blue-600 hover:cursor-pointer transition-all"
                            onClick={(e) => handleEditInternship(internship, e)}
                            title="Modifier le stage"
                          >
                            <svg 
                              xmlns="http://www.w3.org/2000/svg" 
                              className="h-5 w-5" 
                              viewBox="0 0 20 20" 
                              fill="currentColor"
                            >
                              <path 
                                d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" 
                              />
                            </svg>
                          </button>
                          
                          <button
                          className="invisible group-hover:visible text-red-400 hover:text-red-600 hover:cursor-pointer transition-all"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteInternship(internship._id);
                          }}
                          title="Supprimer le stage"
                        >
                          <svg 
                            xmlns="http://www.w3.org/2000/svg" 
                            className="h-5 w-5" 
                            viewBox="0 0 20 20" 
                            fill="currentColor"
                          >
                            <path 
                              fillRule="evenodd" 
                              d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" 
                              clipRule="evenodd" 
                            />
                          </svg>
                        </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredInternships.length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-gray-500">Aucun stage trouvé</p>
                  </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Modal for Creating Account and for new projects*/}
      {isModalOpen && <NewAcc isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} userRole="supervisor" />}
      {isProjectModalOpen && (
  <NewStage 
    isOpen={isProjectModalOpen} 
    onClose={() => {
      setIsProjectModalOpen(false);
      setEditingInternship(null);
    }} 
    onSuccess={() => setRefreshKey(prev => prev + 1)}
    internshipToEdit={editingInternship}
  />
)}
    </div>
  );
};

export default SupervisorDashboard;