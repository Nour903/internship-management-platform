import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AvailabilityModal from './AvailabilityModal';
import RessourcesUtiles from './RessourcesUtiles';
import { FiMessageSquare } from 'react-icons/fi';

// SVG Icons 
const HomeIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>);
const StatsIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>);
const InspirationIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>);
const CalendarIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>);
const ResourcesIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>);
const LogoutIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>);

export default function Sidebar() {
  const navigate = useNavigate();
  const { name, role, logout } = useAuth();
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [showRessourcesModal, setShowRessourcesModal] = useState(false);
  const [activeItem, setActiveItem] = useState('');

  if (!role || role === 'intern') return null;

  const capitalizeName = (name) => {
    return name.charAt(0).toUpperCase() + name.slice(1);
  };

  const displayName = name || 'Utilisateur';
  const initial = displayName.charAt(0).toUpperCase();

  const handleNavigation = (path) => {
    navigate(path);
    setActiveItem(path);
  };

  return (
    <>
      <div className="fixed left-0 top-0 h-screen w-64 bg-gradient-to-b from-gray-800 to-gray-900 text-white p-6 flex flex-col shadow-xl">
        {/* Profile Header */}
        <div className="flex items-center mb-8 pb-6 border-b border-gray-700">
          <div className="bg-blue-500 rounded-full w-10 h-10 flex items-center justify-center mr-3">
            <span className="font-medium text-lg">{initial}</span>
          </div>
          <div>
            <h2 className="text-l font-semibold">{capitalizeName(displayName)}</h2>
            <p className="text-gray-400 text-sm">Bienvenue</p>
          </div>
        </div>

        {/* Navigation */}
        <ul className="space-y-2 flex-1">
          {(role === 'admin' || role === 'supervisor') && (
            <li>
              <button 
                onClick={() => handleNavigation(role === 'admin' ? "/admin" : "/supervisor")}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-all ${
                  activeItem === (role === 'admin' ? "/admin" : "/supervisor") 
                    ? 'text-white font-medium' 
                    : 'text-gray-300 hover:bg-gray-700'
                }`}
              >
                <HomeIcon className="mr-3" />
                Liste des Stagiaires
              </button>
            </li>
          )}

          {/* Chat button */}
          {(role === 'admin' || role === 'supervisor') && (
            <li>
              <button
                onClick={() => handleNavigation("/chat")}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-all ${
                  activeItem === "/chat" 
                    ? 'text-white font-medium' 
                    : 'text-gray-300 hover:bg-gray-700'
                }`}
              >
                <FiMessageSquare className="mr-3" />
                Messagerie
              </button>
            </li>
         )}
          
          {(role === 'admin' || role === 'supervisor') && (
            <li>
              <button
                onClick={() => handleNavigation("/stats")}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-all ${
                  activeItem === "/stats" 
                    ? 'text-white font-medium' 
                    : 'text-gray-300 hover:bg-gray-700'
                }`}
              >
                <StatsIcon className="mr-3" />
                Statistiques
              </button>
            </li>
          )}
          
          <li>
            <button
              onClick={() => handleNavigation("/inspo")}
              className={`w-full flex items-center px-4 py-3 rounded-lg transition-all ${
                activeItem === "/inspo" 
                  ? 'text-white font-medium' 
                  : 'text-gray-300 hover:bg-gray-700'
              }`}
            >
              <InspirationIcon className="mr-3" />
              Inspiration
            </button>
          </li>

          {role === 'supervisor' && (
            <li>
              <button
                onClick={() => {
                  setShowAvailabilityModal(true);
                  setActiveItem('availability');
                }}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-all ${
                  activeItem === 'availability' 
                    ? 'text-white font-medium' 
                    : 'text-gray-300 hover:bg-gray-700'
                }`}
              >
                <CalendarIcon className="mr-3" />
                Disponibilités
              </button>
            </li>
          )}
          
          {role === 'supervisor' && (
            <li>
              <button
                onClick={() => {
                  setShowRessourcesModal(true);
                  setActiveItem('resources');
                }}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-all ${
                  activeItem === 'resources' 
                    ? 'text-white font-medium' 
                    : 'text-gray-300 hover:bg-gray-700'
                }`}
              >
                <ResourcesIcon className="mr-3" />
                Ressources utiles
              </button>
            </li>
          )}
        </ul>

        {/* Logout button */}
        <button
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="mt-auto flex items-center justify-center py-2 px-4 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white transition-colors"
        >
          <LogoutIcon className="mr-2" />
          Déconnexion
        </button>
      </div>

      {/* Modals */}
      {showAvailabilityModal && (
        <AvailabilityModal onClose={() => setShowAvailabilityModal(false)} />
      )}
      
      {showRessourcesModal && (
        <RessourcesUtiles onClose={() => setShowRessourcesModal(false)} />
      )}
    </>
  );
}