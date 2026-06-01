import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { FiX } from 'react-icons/fi';

export default function AvailabilityModal({ onClose }) {
  const { token } = useAuth();
  const joursDeLaSemaine = [
    { id: 'lundi', label: 'Lundi', order: 1 },
    { id: 'mardi', label: 'Mardi', order: 2 },
    { id: 'mercredi', label: 'Mercredi', order: 3 },
    { id: 'jeudi', label: 'Jeudi', order: 4 },
    { id: 'vendredi', label: 'Vendredi', order: 5 }
  ];

  const [selectionMode, setSelectionMode] = useState('individual');
  const [rangeStart, setRangeStart] = useState(null);
  const [selectedDays, setSelectedDays] = useState([]);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:00');
  const [allWeekSelected, setAllWeekSelected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [summaryText, setSummaryText] = useState('');

  // Fetch existing availability on component mount
  useEffect(() => {
    const fetchAvailability = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/availability', {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error('Failed to fetch availability');
        }

        const data = await response.json();
        if (data.dispo) {
          try {
            const parsedDispo = JSON.parse(data.dispo);
            setSelectedDays(parsedDispo.jours || []);
            setStartTime(parsedDispo.horaires?.début || '08:00');
            setEndTime(parsedDispo.horaires?.fin || '17:00');
            setSummaryText(data.summaryText || getSelectedDaysText(parsedDispo.jours || [],
               parsedDispo.horaires?.début || '08:00', parsedDispo.horaires?.fin || '17:00'));
          } catch (e) {
            console.error('Error parsing availability data', e);
          }
        }
      } catch (err) {
        console.error('Error fetching availability:', err);
      }
    };

    fetchAvailability();
  }, []);

  // Update allWeekSelected when selectedDays changes
  useEffect(() => {
    const allSelected = joursDeLaSemaine.every(day => 
      selectedDays.includes(day.id)
    );
    setAllWeekSelected(allSelected);
    setSummaryText(getSelectedDaysText(selectedDays, startTime, endTime));
  }, [selectedDays, startTime, endTime]);

  const generateTimeOptions = () => {
    const options = [];
    for (let hour = 8; hour <= 18; hour++) {
      options.push(`${hour.toString().padStart(2, '0')}:00`);
      if (hour !== 18) {
        options.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    return options;
  };

  const heures = generateTimeOptions();

  const getSelectedDaysText = (days, start, end) => {
    if (selectedDays.length === 0) return '';
    
    const sortedDays = [...selectedDays].sort((a, b) => {
      const dayA = joursDeLaSemaine.find(d => d.id === a);
      const dayB = joursDeLaSemaine.find(d => d.id === b);
      return dayA.order - dayB.order;
    });

    let isContinuous = true;
    for (let i = 1; i < sortedDays.length; i++) {
      const prevDay = joursDeLaSemaine.find(d => d.id === sortedDays[i-1]);
      const currentDay = joursDeLaSemaine.find(d => d.id === sortedDays[i]);
      if (currentDay.order !== prevDay.order + 1) {
        isContinuous = false;
        break;
      }
    }

    if (isContinuous && sortedDays.length > 1) {
      const firstDay = joursDeLaSemaine.find(d => d.id === sortedDays[0]);
      const lastDay = joursDeLaSemaine.find(d => d.id === sortedDays[sortedDays.length-1]);
      return `Du ${firstDay.label} au ${lastDay.label}, de ${start} à ${end}`;
    } else if (sortedDays.length === 1) {
      const day = joursDeLaSemaine.find(d => d.id === sortedDays[0]);
      return `Le ${day.label}, de ${start} à ${end}`;
    } else {
      const dayLabels = sortedDays.map(id => {
        const day = joursDeLaSemaine.find(d => d.id === id);
        return day.label;
      });
      return `${dayLabels.join(', ')}, de ${start} à ${end}`;
    }
  };

  const handleDayClick = (dayId) => {
    if (selectionMode === 'range') {
      if (!rangeStart) {
        setRangeStart(dayId);
        setSelectedDays([dayId]);
      } else {
        const startIndex = joursDeLaSemaine.findIndex(d => d.id === rangeStart);
        const endIndex = joursDeLaSemaine.findIndex(d => d.id === dayId);
        
        const start = Math.min(startIndex, endIndex);
        const end = Math.max(startIndex, endIndex);
        
        const newSelectedDays = [];
        for (let i = start; i <= end; i++) {
          newSelectedDays.push(joursDeLaSemaine[i].id);
        }
        
        setSelectedDays(newSelectedDays);
        setRangeStart(null);
      }
    } else {
      setSelectedDays(prev =>
        prev.includes(dayId)
          ? prev.filter(id => id !== dayId)
          : [...prev, dayId]
      );
    }
  };

  const toggleAllWeek = () => {
    if (allWeekSelected) {
      setSelectedDays([]);
    } else {
      setSelectedDays(joursDeLaSemaine.map(day => day.id));
    }
  };

  const toggleSelectionMode = () => {
    setSelectionMode(prev => prev === 'individual' ? 'range' : 'individual');
    setRangeStart(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (selectedDays.length === 0) {
      setError('Veuillez sélectionner au moins un jour');
      return;
    }

    const availability = {
      jours: selectedDays,
      horaires: { début: startTime, fin: endTime }
    };

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:5000/api/availability', {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          dispo: JSON.stringify(availability),
          summaryText: summaryText
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save availability');
      }

      onClose();
    } catch (err) {
      console.error('Error saving availability:', err);
      setError(err.message || 'Une erreur est survenue');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 bg-black/50 z-50">
      <div className="bg-white p-6 rounded-xl w-110 shadow-xl">
      <div className="flex justify-between items-center p-1 border-b mb-4">
        <h2 className="text-xl font-semibold mb-1 text-gray-800">Définir vos disponibilités</h2>
        <button 
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <FiX size={24} />
          </button>
        </div>
        {error && (
          <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <label className="block text-gray-700 font-medium">Jours disponibles</label>
              <button
                type="button"
                onClick={toggleSelectionMode}
                className={`text-sm px-3 py-1 rounded ${
                  selectionMode === 'individual' 
                    ? 'bg-gray-200 text-gray-700' 
                    : 'bg-blue-100 text-blue-700'
                }`}
              >
                {selectionMode === 'individual' 
                  ? 'Sélection par plage' 
                  : 'Sélection individuelle'}
              </button>
            </div>
            
            <div className="flex items-center mb-3 pb-2 border-b">
              <input 
                type="checkbox" 
                id="toute-la-semaine"
                checked={allWeekSelected}
                onChange={toggleAllWeek}
                className="mr-3 h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
              />
              <label htmlFor="toute-la-semaine" className="text-gray-700 font-medium">Toute la semaine</label>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              {joursDeLaSemaine.map(day => {
                const isRangeStart = rangeStart === day.id;
                const isSelected = selectedDays.includes(day.id);
                
                return (
                  <div key={day.id} className="flex items-center">
                    <input 
                      type="checkbox" 
                      id={day.id}
                      checked={isSelected}
                      onChange={() => handleDayClick(day.id)}
                      className={`mr-3 h-5 w-5 text-blue-600 rounded focus:ring-blue-500 ${
                        isRangeStart ? 'ring-2 ring-blue-500' : ''
                      }`}
                    />
                    <label 
                      htmlFor={day.id} 
                      className={`text-gray-700 ${
                        isSelected ? 'font-medium' : ''
                      }`}
                    >
                      {day.label}
                    </label>
                  </div>
                );
              })}
            </div>
            
            {selectionMode === 'range' && (
              <div className="mt-2 text-sm text-gray-500">
                {!rangeStart 
                  ? "Cliquez sur le premier jour de votre plage"
                  : "Cliquez sur le dernier jour de votre plage"}
              </div>
            )}
          </div>
          
          <div className="mb-6">
            <label className="block text-gray-700 mb-3 font-medium">Plage horaire</label>
            <div className="flex items-center space-x-3">
              <div className="relative flex-1">
                <select 
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="appearance-none block w-full px-4 py-2.5 text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {heures.map(heure => (
                    <option key={`start-${heure}`} value={heure}>{heure}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              
              <span className="text-gray-500">à</span>
              
              <div className="relative flex-1">
                <select 
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="appearance-none block w-full px-4 py-2.5 text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {heures.map(heure => (
                    <option key={`end-${heure}`} value={heure}>{heure}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            
            {selectedDays.length > 0 && (
              <div className="mt-3 p-3 bg-gray-50 rounded-lg text-sm text-gray-700">
                {summaryText}
              </div>
            )}
          </div>
          
          <div className="flex justify-end space-x-3">
            <button 
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
            >
              Annuler
            </button>
            <button 
              type="submit"
              disabled={isLoading || selectedDays.length === 0}
              className={`px-5 py-2.5 text-white rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                selectedDays.length === 0 || isLoading
                  ? 'bg-blue-300 cursor-not-allowed' 
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Enregistrement...
                </span>
              ) : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}