import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  FiArrowLeft, FiCalendar, FiUser, FiBook, FiClipboard, 
  FiLock, FiMail, FiMapPin, FiHash, FiFileText,
  FiAward, FiCheckCircle, FiClock, FiTrendingUp
} from "react-icons/fi";
import Documents from '../components/documents';

const InternshipDetails = () => {
  const { id } = useParams();
  const { token, userRole } = useAuth();
  const navigate = useNavigate();
  const [internship, setInternship] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showDocumentsModal, setShowDocumentsModal] = useState(false);

  // Date formatting functions
  const formatDate = (dateString) => {
    if (!dateString) return 'Non spécifié';
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('fr-FR', options);
  };

  const formatPeriod = (start, end) => {
    if (!start || !end) return 'Non spécifié';
    try {
      const startDate = new Date(start);
      const endDate = new Date(end);
      return `${startDate.toLocaleDateString('fr-FR')} - ${endDate.toLocaleDateString('fr-FR')}`;
    } catch {
      return 'Date invalide';
    }
  };

  // Calculate duration in days
  const calculateDuration = (start, end) => {
    if (!start || !end) return 0;
    try {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const diffTime = Math.abs(endDate - startDate);
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch {
      return 0;
    }
  };

  // Determine status based on end date
  const getStatus = (endDate) => {
    if (!endDate) return 'En cours';
    try {
      const end = new Date(endDate);
      const today = new Date();
      return today > end ? 'Terminée' : 'En cours';
    } catch {
      return 'En cours';
    }
  };

  useEffect(() => {
    const fetchInternship = async () => {
      try {
        const endpoint = userRole === 'admin' 
          ? 'http://localhost:5000/api/admin/internships' 
          : 'http://localhost:5000/api/internships/my-internships';

        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include'
        });

        if (!response.ok) throw new Error('Échec du chargement des stages');

        const data = await response.json();
        const foundInternship = data.find(i => i._id === id);

        if (!foundInternship) throw new Error('Stage non trouvé');

        // Calculate duration and status
        const duration = calculateDuration(
          foundInternship.duration.start, 
          foundInternship.duration.end
        );
        const status = getStatus(foundInternship.duration.end);

        setInternship({
          ...foundInternship,
          duration: {
            ...foundInternship.duration,
            days: duration
          },
          status
        });
        setError(null);
      } catch (error) {
        console.error('Erreur:', error);
        setError(error.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchInternship();
  }, [id, token, userRole]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-7xl mx-auto animate-pulse space-y-6">
          <div className="h-10 bg-slate-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-40 bg-slate-200 rounded-xl"></div>
            <div className="h-40 bg-slate-200 rounded-xl"></div>
            <div className="h-40 bg-slate-200 rounded-xl"></div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-96 bg-slate-200 rounded-xl"></div>
            <div className="h-96 bg-slate-200 rounded-xl"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md text-center bg-white p-8 rounded-xl shadow-sm">
          <div className="text-red-500 text-xl mb-4">{error}</div>
          <button
            onClick={() => navigate(-1)}
            className="px-6 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors"
          >
            Retour
          </button>
        </div>
      </div>
    );
  }

  if (!internship) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md text-center bg-white p-8 rounded-xl shadow-sm">
          <div className="text-red-500 text-xl mb-4">Stage non trouvé</div>
          <button
            onClick={() => navigate(-1)}
            className="px-6 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors"
          >
            Retour
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <Documents 
        isOpen={showDocumentsModal}
        onClose={() => setShowDocumentsModal(false)}
        internshipId={id}
        userRole={userRole}
      />

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center text-cyan-600 hover:text-cyan-800 transition-colors"
          >
            <FiArrowLeft className="mr-2" /> Retour
          </button>
          <button
            onClick={() => setShowDocumentsModal(true)}
            className="flex items-center px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors shadow-sm"
          >
            <FiFileText className="mr-2" />
            Documents
          </button>
        </div>

        {/* Title and Status */}
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                {internship.domain}
                <span className="ml-3 bg-cyan-100 text-cyan-800 px-3 py-1 rounded-full text-sm font-medium">
                  {internship.type === 'binome' ? 'Binôme' : 'Individuel'}
                </span>
              </h1>
              <p className="text-slate-500 mt-1 flex items-center">
                <FiCalendar className="mr-2" />
                {formatPeriod(internship.duration.start, internship.duration.end)}
              </p>
            </div>
            <div className="mt-4 md:mt-0">
              <div className="flex items-center">
                <div className="w-10 h-10 bg-cyan-100 rounded-full flex items-center justify-center mr-3 text-cyan-600">
                  <FiAward />
                </div>
                <div>
                  <p className="text-sm text-slate-500">Statut</p>
                  <p className="font-semibold text-slate-800">
                    {internship.status || 'En cours'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

  {/* Stats Cards */}
  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
    {/* Progress Card */}
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-slate-700 flex items-center">
          <FiTrendingUp className="mr-2 text-cyan-600" />
          Progression
        </h3>
        <span className="text-cyan-600 font-semibold">{internship.progress}%</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2">
        <div
          className="bg-gradient-to-r from-cyan-400 to-cyan-600 h-2 rounded-full"
          style={{ width: `${internship.progress}%` }}
        />
      </div>
      <p className="text-xs text-slate-500 mt-2">
        {internship.type === 'binome' ? 'Progression du binôme' : 'Progression du stagiaire'}
      </p>
    </div>

    {/* Duration Card */}
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
      <h3 className="font-medium text-slate-700 flex items-center mb-4">
        <FiClock className="mr-2 text-cyan-600" />
        Durée
      </h3>
      <p className="text-2xl font-bold text-slate-800">
        {internship.duration?.days || calculateDuration(internship.duration.start, internship.duration.end)} jours
      </p>
      <p className="text-sm text-slate-500 mt-1">
        {formatPeriod(internship.duration.start, internship.duration.end)}
      </p>
    </div>

          {/* Supervisor Card */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h3 className="font-medium text-slate-700 flex items-center mb-4">
              <FiUser className="mr-2 text-cyan-600" />
              Encadrant
            </h3>
            {internship.supervisor ? (
              <div className="flex items-center">
                <div className="w-10 h-10 bg-cyan-100 rounded-full flex items-center justify-center mr-3 text-cyan-600">
                  {internship.supervisor.name?.charAt(0) || 'E'}
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{internship.supervisor.name}</p>
                  <p className="text-sm text-slate-500">{internship.supervisor.email}</p>
                </div>
              </div>
            ) : (
              <p className="text-slate-500">Non spécifié</p>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Interns Section */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h2 className="text-xl font-bold text-slate-800 flex items-center mb-6">
              <FiUser className="mr-2 text-cyan-600" />
              {internship.type === 'binome' ? 'Binôme' : 'Stagiaire'}
            </h2>
            
            <div className="space-y-6">
              {internship.interns?.map((intern, index) => (
                <div key={intern._id || index} className="p-4 rounded-lg border border-slate-100 hover:border-cyan-200 transition-colors">
                  <div className="flex items-center mb-4">
                    <div className="w-12 h-12 bg-gradient-to-r from-cyan-400 to-cyan-600 rounded-full flex items-center justify-center mr-4 text-white font-bold">
                      {intern.name?.charAt(0) || 'S'}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-800">{intern.name || 'Non spécifié'}</h3>
                      <p className="text-sm text-cyan-600">{intern.email}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem icon={<FiCalendar />} label="Date de Naissance" value={formatDate(intern.birthDate)} />
                    <DetailItem icon={<FiHash />} label="CIN" value={intern.cin} />
                    <DetailItem icon={<FiMapPin />} label="Adresse" value={intern.address} />
                    <DetailItem icon={<FiBook />} label="Établissement" value={`${intern.universityType} - ${intern.universityName}`} />
                    <DetailItem icon={<FiClipboard />} label="Branche" value={intern.branch} />
                    <DetailItem icon={<FiMail />} label="Email" value={intern.email} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Project Details */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
              <h2 className="text-xl font-bold text-slate-800 flex items-center mb-6">
                <FiBook className="mr-2 text-cyan-600" />
                Détails du Projet
              </h2>
              
              <div className="space-y-4">
                <DetailItem icon={<FiClipboard />} label="Type de Stage" value={internship.stageType} />
                <DetailItem icon={<FiMapPin />} label="Domaine" value={internship.domain} />
                <DetailItem 
                  icon={<FiCalendar />}
                  label="Période" 
                  value={formatPeriod(internship.duration.start, internship.duration.end)} 
                />
                {internship.accessCode && (
                  <DetailItem icon={<FiLock />} label="Code d'Accès" value={internship.accessCode} />
                )}
              </div>

              {internship.subject && (
                <div className="mt-6 bg-cyan-50 p-4 rounded-lg border border-cyan-100">
                  <h3 className="font-semibold text-slate-800 mb-2">Sujet du Projet</h3>
                  <p className="text-slate-700">{internship.subject}</p>
                </div>
              )}
            </div>

            {/* Tasks Section */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
              <h2 className="text-xl font-bold text-slate-800 flex items-center mb-6">
                <FiCheckCircle className="mr-2 text-cyan-600" />
                Liste de Tâches
              </h2>
              
              <div className="grid grid-cols-1 gap-3">
                {internship.checklist?.map((item, index) => (
                  <div key={index} className="flex items-center p-3 bg-cyan-50 rounded-lg hover:bg-cyan-100 transition-colors border border-cyan-100">
                    <div className="w-8 h-8 bg-cyan-600 text-white rounded-full flex items-center justify-center mr-3 flex-shrink-0">
                      <span className="text-sm">{index + 1}</span>
                    </div>
                    <span className="text-slate-800">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DetailItem = ({ icon, label, value, className }) => (
  <div className={`flex items-start ${className}`}>
    <div className="w-6 h-6 bg-cyan-100 rounded-full flex items-center justify-center mr-3 text-cyan-600 mt-1">
      {icon}
    </div>
    <div className="flex-1">
      <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">{label}</label>
      <div className="text-slate-800 font-medium break-words">
        {value || 'Non spécifié'}
      </div>
    </div>
  </div>
);

export default InternshipDetails;