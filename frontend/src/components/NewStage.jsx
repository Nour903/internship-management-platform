import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import useChecklist from '../hooks/useChecklist';

const NewStage = ({ isOpen, onClose, onSuccess, internshipToEdit }) => {
  const { token } = useAuth();
  const [numInterns, setNumInterns] = useState(1);
  const [interns, setInterns] = useState([]);
  const [isEditingChecklist, setIsEditingChecklist] = useState(false);
  const [generatedCode, setGeneratedCode] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [availableInterns, setAvailableInterns] = useState([]);
  const [showInternDropdown, setShowInternDropdown] = useState(null);
  const [isLoadingInterns, setIsLoadingInterns] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [internshipData, setInternshipData] = useState({
    type: 'individual', 
    stageType: 'PFE',   
    duration: { start: '', end: '' },
    subject: '',
    domain: 'Dev Web'
  });

  const {
    checklist,
    domainChecklists,
    setChecklist, 
  } = useChecklist(internshipData.domain);

  // Fetch interns from backend
  useEffect(() => {
    const fetchInterns = async () => {
      if (!isOpen) return;
      
      setIsLoadingInterns(true);
      try {
        const response = await fetch('http://localhost:5000/api/users/interns', {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          throw new Error('Failed to fetch interns');
        }
        
        const data = await response.json();
        setAvailableInterns(data.map(intern => ({
          id: intern._id,
          name: intern.name,
          email: intern.email,
          cin: intern.cin
        })));
      } catch (error) {
        console.error('Error fetching interns:', error);
      } finally {
        setIsLoadingInterns(false);
      }
    };

    fetchInterns();
  }, [isOpen, token]);

  const generateAccessCode = () => {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return code;
  };

  useEffect(() => {
    if (!isEditingChecklist) {
      setChecklist(domainChecklists[internshipData.domain] || []);
    }
  }, [internshipData.domain]);

  useEffect(() => {
    setInterns(prev => [...prev.slice(0, numInterns)].concat(
      Array(Math.max(numInterns - prev.length, 0)).fill({})
    ));
  }, [numInterns]);

  const handleInternChange = (index, field, value) => {
    const newInterns = [...interns];
    newInterns[index] = { ...newInterns[index], [field]: value };
    setInterns(newInterns);
    if (field === 'name') {
      setSearchQuery(value); 
    }
  };

  const selectIntern = (index, intern) => {
    const newInterns = [...interns];
    newInterns[index] = {
      ...newInterns[index],
      name: intern.name,
      email: intern.email,
      cin: intern.cin,
      _id: intern.id // Store the intern ID for backend reference
    };
    setInterns(newInterns);
    setShowInternDropdown(null);
    setSearchQuery('');
  };

  const filteredInterns = availableInterns.filter(intern =>
    intern.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    if (internshipToEdit) {
      // Set internship data
      setInternshipData({
        type: internshipToEdit.type,
        stageType: internshipToEdit.stageType,
        duration: {
          start: new Date(internshipToEdit.duration.start).toISOString().split('T')[0],
          end: new Date(internshipToEdit.duration.end).toISOString().split('T')[0]
        },
        domain: internshipToEdit.domain,
        subject: internshipToEdit.subject
      });

      // Set checklist
      setChecklist(internshipToEdit.checklist || []);

      // Set interns
      setNumInterns(internshipToEdit.interns.length);
      setInterns(internshipToEdit.interns.map(intern => ({
        _id: intern._id,
        name: intern.name,
        birthDate: intern.birthDate ? new Date(intern.birthDate).toISOString().split('T')[0] : '',
        cin: intern.cin,
        address: intern.address,
        universityType: intern.universityType,
        universityName: intern.universityName,
        branch: intern.branch,
        email: intern.email
      })));
    } else {
      // Reset form for new internship
      setInternshipData({
        type: 'individual', 
        stageType: 'PFE',   
        duration: { start: '', end: '' },
        subject: '',
        domain: 'Dev Web'
      });
      setNumInterns(1);
      setInterns([{}]);
      setChecklist([]);
    }
  }, [internshipToEdit]);


  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const formattedData = {
        type: internshipData.type,
        stageType: internshipData.stageType,
        duration: {
          start: new Date(internshipData.duration.start).toISOString(),
          end: new Date(internshipData.duration.end).toISOString()
        },
        domain: internshipData.domain,
        subject: internshipData.subject,
        checklist,
        interns: interns.map(intern => ({
          _id: intern._id, 
          name: intern.name,
          birthDate: new Date(intern.birthDate).toISOString().split('T')[0], 
          cin: intern.cin,
          address: intern.address,
          universityType: intern.universityType, 
          universityName: intern.universityName, 
          branch: intern.branch,                 
          email: intern.email
        }))
      };

      let response;
      if (internshipToEdit) {
        // Update existing internship
        response = await fetch(`http://localhost:5000/api/internships/${internshipToEdit._id}`, {
          method: "PUT",
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(formattedData)
        });
      } else {
        // Create new internship
        const accessCode = generateAccessCode();
        formattedData.accessCode = accessCode;
        
        response = await fetch('http://localhost:5000/api/internships', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(formattedData)
        });

        // Show access code only for new internships
        if (response.ok) {
          setGeneratedCode(accessCode);
        }
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save internship');
      }

      // For updates, just close the modal and refresh
      if (internshipToEdit) {
        onSuccess();
        onClose();
      }
      
    } catch (error) {
      console.error('Error saving internship:', error);
      alert(error.message || 'Failed to save internship');
    }
  };
  
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 bg-black/50 z-50">
      <div className="bg-white rounded-xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          {internshipToEdit ? 'Modifier le Stage' : 'Ajouter un Stage'}
        </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
            aria-label="Fermer la fenêtre"
          >
            &times;
          </button>
        </div>
  
        <form onSubmit={handleSubmit} className="space-y-6">
        {!internshipToEdit && (
  <>
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">
        Nombre de stagiaires :
      </label>
      <div className="flex gap-4">
        {['individual', 'binome'].map(type => (
          <label key={type} className="flex items-center gap-2">
            <input
              type="radio"
              name="internshipType"
              checked={internshipData.type === type}
              onChange={() => {
                setInternshipData(prev => ({ ...prev, type }));
                setNumInterns(type === 'binome' ? 2 : 1);
              }}
              className="h-4 w-4 text-blue-600"
            />
            {type === 'binome' ? 'Binôme' : 'Individuel'}
          </label>
        ))}
      </div>
    </div>

    {interns.map((_, index) => (
                <div key={index} className="space-y-4 border p-4 rounded-lg relative">
                  <h3 className="font-medium">Stagiaire {index + 1} :</h3>
                  
                  {/* Name field with dropdown */}
                  <div className="relative">
                    <label className="block text-sm font-medium text-gray-700">Nom & Prénom</label>
                    <div className="flex gap-2">
                      <input
                        required
                        className="w-full px-3 py-2 border rounded-lg"
                        value={interns[index]?.name || ''}
                        onChange={(e) => handleInternChange(index, 'name', e.target.value)}
                        onFocus={() => setShowInternDropdown(index)}
                        placeholder="Rechercher un stagiaire..."
                      />
                      <button
                        type="button"
                        onClick={() => setShowInternDropdown(showInternDropdown === index ? null : index)}
                        className="px-3 py-2 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200"
                        disabled={isLoadingInterns}
                      >
                        {isLoadingInterns ? '...' : showInternDropdown === index ? '×' : '▼'}
                      </button>
                    </div>
                    
                    {showInternDropdown === index && (
                      <div className="absolute z-10 mt-1 w-full bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {isLoadingInterns ? (
                          <div className="p-4 text-center text-gray-500">Chargement...</div>
                        ) : filteredInterns.length === 0 ? (
                          <div className="p-4 text-center text-gray-500">Aucun stagiaire trouvé</div>
                        ) : (
                          filteredInterns.map(intern => (
                            <div
                              key={intern.id}
                              className="p-2 hover:bg-blue-50 cursor-pointer border-b border-gray-100"
                              onClick={() => selectIntern(index, intern)}
                            >
                              <div className="font-medium">{intern.name}</div>
                              <div className="text-sm text-gray-600">{intern.email}</div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

        {/* Email and CIN fields (read-only) */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">E-mail</label>
            <input
              type="email"
              required
              readOnly
              className="w-full px-3 py-2 border rounded-lg bg-gray-100"
              value={interns[index]?.email || ''}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">N° CIN</label>
            <input
              required
              readOnly
              className="w-full px-3 py-2 border rounded-lg bg-gray-100"
              value={interns[index]?.cin || ''}
            />
          </div>
        </div>

        {/* availability fields that user needs to fill */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Date de Naissance</label>
            <input
              type="date"
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={interns[index]?.birthDate || ''}
              onChange={(e) => handleInternChange(index, 'birthDate', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Adresse</label>
            <input
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={interns[index]?.address || ''}
              onChange={(e) => handleInternChange(index, 'address', e.target.value)}
            />
          </div>

          <div className="col-span-2 space-y-2">
            <label className="block text-sm font-medium text-gray-700">Etablissement Universitaire</label>
            <div className="flex gap-6">
              {['Faculté', 'Campus', 'Institut', 'École'].map((type) => (
                <label key={type} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`establishment-${index}`}
                    value={type}
                    checked={interns[index]?.universityType === type}
                    onChange={(e) => handleInternChange(index, 'universityType', e.target.value)}
                    className="h-4 w-4 text-blue-600"
                    required
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Nom de l'Etablissement Universitaire</label>
            <input
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={interns[index]?.universityName|| ''}
              onChange={(e) => handleInternChange(index, 'universityName', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Branche</label>
            <input
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={interns[index]?.branch || ''}
              onChange={(e) => handleInternChange(index, 'branch', e.target.value)}
            />
          </div>
        </div>
      </div>
    ))}
  </>
)}
  
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Durée de Stage : Du</label>
                <input
                  type="date"
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={internshipData.duration.start}
                  onChange={e => setInternshipData(prev => ({
                    ...prev,
                    duration: { ...prev.duration, start: e.target.value }
                  }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Au</label>
                <input
                  type="date"
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={internshipData.duration.end}
                  onChange={e => setInternshipData(prev => ({
                    ...prev,
                    duration: { ...prev.duration, end: e.target.value }
                  }))}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Type de Stage</label>
              <select
                className="w-full px-3 py-2 border rounded-lg"
                value={internshipData.stageType || 'PFE'}
                onChange={(e) => setInternshipData(prev => ({
                  ...prev,
                  stageType: e.target.value
                }))}
              >
                {['PFE', 'PFA', "Stage d'observation", 'Travail sur le terrain', 'Stage de Perfectionnement'].map(option => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
  
            {['PFE', 'PFA'].includes(internshipData.stageType) && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Sujet de projet</label>
                <input
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={internshipData.subject}
                  onChange={(e) => setInternshipData(prev => ({ ...prev, subject: e.target.value }))}
                />
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-gray-700">Domaine de stage</label>
              <select
                className="w-full px-3 py-2 border rounded-lg"
                value={internshipData.domain}
                onChange={e => setInternshipData(prev => ({ ...prev, domain: e.target.value }))}
              >
                {Object.keys(domainChecklists).map(domain => (
                  <option key={domain} value={domain}>{domain}</option>
                ))}
              </select>
              <div className="mt-4">
                <h3 className="text-md font-semibold mb-2">Liste de tâches</h3>
                <textarea
                  value={checklist.join('\n')}
                  onChange={(e) => setChecklist(e.target.value.split('\n'))}
                  readOnly={!isEditingChecklist}
                  className={`w-full p-3 border rounded-lg min-h-[150px] ${
                    !isEditingChecklist ? 'bg-gray-100' : 'bg-white'
                  }`}
                  placeholder="Sélectionnez un domaine pour voir la checklist..."
                />
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingChecklist) {
                      const cleanedChecklist = checklist
                        .map(item => item.trim())
                        .filter(item => item.length > 0);
                      setChecklist(cleanedChecklist);
                    }
                    setIsEditingChecklist(!isEditingChecklist);
                  }}
                  className="mt-2 px-4 py-2 text-sm bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
                >
                  {isEditingChecklist ? 'Enregistrer les modifications' : 'Modifier les tâches'}
                </button>
              </div>
            </div>
          </div>
  
          <div className="flex justify-end gap-4 mt-6">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-600 hover:text-gray-800 hover:cursor-pointer">
              Annuler
            </button>
            <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 hover:cursor-pointer">
              {internshipToEdit ? 'Mettre à jour' : 'Ajouter'}
            </button>
          </div>
        </form>
      </div>
      
      {generatedCode && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md text-center">
            <h3 className="text-xl font-bold mb-4">Code d'accès au stage</h3>
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                {internshipData.type === 'binome' 
                  ? "Partagez ce code avec les membres du binôme :"
                  : "Voici le code d'accès pour ce stage individuel :"}
              </p>
              <div className="flex items-center justify-center gap-2">
                <code className="text-2xl font-mono bg-gray-100 p-2 rounded">
                  {generatedCode}
                </code>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(generatedCode);
                      setIsCopied(true);
                      setTimeout(() => setIsCopied(false), 2000);
                    } catch (err) {
                      console.error('Erreur de copie:', err);
                    }
                  }}
                  className="p-2 hover:bg-gray-100 rounded transition-all duration-300"
                  title={isCopied ? "Copié !" : "Copier"}
                >
                  {isCopied ? (
                    <span className="text-green-500">✓</span>
                  ) : (
                    <span>⎘</span>
                  )}
                </button>
              </div>
            </div>
            <button
              onClick={() => {
                setGeneratedCode(null);
                onSuccess();
                onClose();
              }}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
          </div>
        );
      };

export default NewStage;