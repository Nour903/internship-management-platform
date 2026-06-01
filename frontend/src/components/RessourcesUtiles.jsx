import React, { useState, useEffect, useCallback } from 'react';
import { FiX, FiLink2, FiUpload, FiTrash2, FiDownload } from 'react-icons/fi';
import { domainChecklists } from '../data/checklistData';
import { useAuth } from '../contexts/AuthContext';

export default function RessourcesUtiles({ onClose }) {
  const { token } = useAuth();
  const [domaineSelectionne, setDomaineSelectionne] = useState('');
  const [liens, setLiens] = useState([]);
  const [newLink, setNewLink] = useState({ title: '', url: '' });
  const [fichiers, setFichiers] = useState([]);
  const [enChargement, setEnChargement] = useState(false);
  const [ressourcesExistantes, setRessourcesExistantes] = useState({ links: [], documents: [] });
  const [linksToDelete, setLinksToDelete] = useState([]);
  const [docsToDelete, setDocsToDelete] = useState([]);

  const domaines = Object.keys(domainChecklists);

  useEffect(() => {
    if (!domaineSelectionne) {
      setLiens([]);
      setFichiers([]);
      setLinksToDelete([]);
      setDocsToDelete([]);
      setRessourcesExistantes({ links: [], documents: [] });
      return;
    }

    const chargerRessources = async () => {
      try {
        const encodedDomain = encodeURIComponent(domaineSelectionne);
        const url = `http://localhost:5000/api/resources/${encodedDomain}?t=${Date.now()}`;

        const reponse = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          credentials: 'include'
        });

        if (!reponse.ok) {
          const errorData = await reponse.json();
          throw new Error(errorData.error || 'Failed to fetch resources');
        }

        const donnees = await reponse.json();

        setRessourcesExistantes({
          links: Array.isArray(donnees.links) ? donnees.links : [],
          documents: Array.isArray(donnees.documents) ? donnees.documents : []
        });
        setLiens(donnees.links?.map(lien => ({
          id: lien._id.toString(),
          title: lien.title,
          url: lien.url
        })) || []);
        setFichiers(donnees.documents?.length ? [] : fichiers);
        setLinksToDelete([]);
        setDocsToDelete([]);
      } catch (erreur) {
        console.error('Erreur lors du chargement des ressources:', erreur);
        setRessourcesExistantes({ links: [], documents: [] });
        setLiens([]);
        setFichiers([]);
        setLinksToDelete([]);
        setDocsToDelete([]);
      }
    };

    chargerRessources();
  }, [domaineSelectionne, token]);

  const handleAddLink = () => {
    if (!newLink.title || !newLink.url) return;

    const tempId = `temp-${Date.now()}`;
    setLiens(prev => [...prev, { ...newLink, id: tempId }]);
    setNewLink({ title: '', url: '' });
  };

  const handleDeleteLink = async (id) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce lien ?')) return;

    if (id.includes('temp')) {
      setLiens(prev => prev.filter(lien => lien.id !== id));
    } else {
      try {
        setLinksToDelete(prev => [...prev, id]);
        setLiens(prev => prev.filter(lien => lien.id !== id));

        const encodedDomain = encodeURIComponent(domaineSelectionne);
        const response = await fetch(
          `http://localhost:5000/api/resources/${encodedDomain}/links/${id}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            credentials: 'include',
          }
        );

        if (!response.ok) throw new Error('Delete failed');

        setLinksToDelete(prev => prev.filter(linkId => linkId !== id));
      } catch (error) {
        const originalLink = ressourcesExistantes?.links?.find(l => l._id.toString() === id);
        if (originalLink) {
          setLiens(prev => [
            ...prev,
            {
              id: originalLink._id.toString(),
              title: originalLink.title,
              url: originalLink.url
            }
          ]);
        }
      }
    }
  };

  const handleFileUpload = (e) => {
    const newFiles = Array.from(e.target.files);
    setFichiers(prev => [...prev, ...newFiles]);
  };

  const handleDownloadDocument = useCallback((doc) => {
    if (doc.id.includes('temp')) {
      window.open(doc.filePath, '_blank');
    } else {
      const downloadPath = doc.filePath.startsWith('/')
        ? doc.filePath
        : `/${doc.filePath}`;
      window.open(`http://localhost:5000${downloadPath}`, '_blank');
    }
  }, []);

  const handleDeleteDocument = useCallback((docId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce document ?')) return;

    if (docId.includes('temp')) {
      setFichiers(prev => prev.filter(file =>
        `temp-${file.lastModified}-${file.name}` !== docId
      ));
    } else {
      setDocsToDelete(prev => [...prev, docId]);
      setRessourcesExistantes(prev => ({
        ...prev,
        documents: prev.documents.filter(doc => doc._id.toString() !== docId)
      }));
    }
  }, []);

  const soumettreFormulaire = async (e) => {
    e.preventDefault();

    if (!domaineSelectionne) {
      alert('Veuillez sélectionner un domaine');
      return;
    }

    setEnChargement(true);

    try {
      const encodedDomain = encodeURIComponent(domaineSelectionne);

      if (docsToDelete.length > 0) {
        const deletePromises = docsToDelete.map(docId =>
          fetch(
            `http://localhost:5000/api/resources/${encodedDomain}/documents/${docId}`,
            {
              method: 'DELETE',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
              },
              credentials: 'include',
            }
          ).then(response => {
            if (!response.ok) throw new Error('Delete failed');
            return response.json();
          })
        );

        await Promise.all(deletePromises);
        setDocsToDelete([]);
      }

      const linksToSave = liens.filter(lien => !linksToDelete.includes(lien.id));

      const sanitizedLinks = linksToSave.map(link => ({
        ...link,
        url: link.url.includes('://') ? link.url : `https://${link.url}`
      }));

      const formData = new FormData();
      formData.append('domain', domaineSelectionne);
      formData.append('links', JSON.stringify(sanitizedLinks));

      fichiers.forEach(fichier => {
        formData.append('documents', fichier);
      });

      // Log FormData for debugging
      for (let [key, value] of formData.entries()) {
        console.log(key, value);
      }

      const reponse = await fetch(`http://localhost:5000/api/resources/${encodedDomain}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        credentials: 'include',
        body: formData
      });

      if (!reponse.ok) {
        const errorData = await reponse.json();
        console.error('Server error response:', errorData);
        throw new Error(errorData.error || 'Échec de l\'enregistrement des ressources');
      }

      const donnees = await reponse.json();

      setRessourcesExistantes({
        links: Array.isArray(donnees.links) ? donnees.links : [],
        documents: Array.isArray(donnees.documents) ? donnees.documents : []
      });
      setLiens(donnees.links?.map(lien => ({
        id: lien._id.toString(),
        title: lien.title,
        url: lien.url
      })) || []);
      setFichiers([]);
      setLinksToDelete([]);

      alert('Ressources enregistrées avec succès !');
      onClose();
    } catch (erreur) {
      console.error('Erreur lors de la soumission:', erreur);
      alert(`Erreur: ${erreur.message}`);
    } finally {
      setEnChargement(false);
    }
  };

  const documents = [
    ...(ressourcesExistantes.documents
      ? ressourcesExistantes.documents
          .filter(doc => !docsToDelete.includes(doc._id.toString()))
          .map(doc => ({
            id: doc._id.toString(),
            name: doc.name,
            size: doc.size,
            filePath: doc.filePath,
            mimeType: doc.mimetype // Corrected typo
          }))
      : []),
    ...fichiers.map(file => ({
      id: `temp-${file.lastModified}-${file.name}`,
      name: file.name,
      size: `${(file.size / 1024).toFixed(1)} KB`,
      filePath: URL.createObjectURL(file),
      mimeType: file.type
    }))
  ];

  useEffect(() => {
    return () => {
      fichiers.forEach(file => {
        URL.revokeObjectURL(URL.createObjectURL(file));
      });
    };
  }, [fichiers]);

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 bg-black/50 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div className="flex justify-between items-center border-b p-4">
          <h2 className="text-xl font-semibold">Ressources Utiles</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <FiX size={24} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Domaine de stage
            </label>
            <select
              className="w-full px-3 py-2 border rounded-lg"
              value={domaineSelectionne}
              onChange={(e) => setDomaineSelectionne(e.target.value)}
            >
              <option value="">-- Choisir un domaine --</option>
              {domaines.map(domaine => (
                <option key={domaine} value={domaine}>
                  {domaine}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-lg font-semibold mb-4 flex items-center">
                <FiLink2 className="mr-2" /> Liens utiles
              </h3>

              <div className="mb-4">
                <input
                  type="text"
                  placeholder="Titre du lien"
                  className="w-full px-3 py-2 border rounded mb-2"
                  value={newLink.title}
                  onChange={(e) => setNewLink({ ...newLink, title: e.target.value })}
                />
                <input
                  type="url"
                  placeholder="URL (https://example.com)"
                  className="w-full px-3 py-2 border rounded mb-2"
                  value={newLink.url}
                  onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                  pattern="https?://.+"
                />
                <button
                  onClick={handleAddLink}
                  className="w-full px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
                  disabled={!newLink.title || !newLink.url}
                >
                  Ajouter le lien
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {liens.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">Aucun lien ajouté</p>
                ) : (
                  liens.map(lien => (
                    <div key={lien.id} className="flex justify-between items-center p-2 border rounded bg-white">
                      <a
                        href={lien.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline truncate flex-1"
                        title={lien.title}
                      >
                        {lien.title}
                      </a>
                      <button
                        onClick={() => handleDeleteLink(lien.id)}
                        className="text-red-500 hover:text-red-700 ml-2 p-1"
                        aria-label="Supprimer le lien"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-lg font-semibold mb-4 flex items-center">
                <FiUpload className="mr-2" /> Documents
              </h3>

              <label className="block mb-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-blue-400 transition-colors bg-white">
                  <input
                    type="file"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                  />
                  <FiUpload className="mx-auto text-2xl text-gray-400 mb-2" />
                  <p className="text-gray-600">Cliquez pour téléverser des fichiers</p>
                  <p className="text-xs text-gray-500 mt-1">PDF, DOC, PPT, XLS</p>
                </div>
              </label>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {documents.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">Aucun document ajouté</p>
                ) : (
                  documents.map(doc => (
                    <div key={doc.id} className="flex justify-between items-center p-2 border rounded bg-white">
                      <div
                        className="flex items-center cursor-pointer hover:text-blue-600 flex-1"
                        onClick={() => handleDownloadDocument(doc)}
                        title="Télécharger"
                      >
                        <FiDownload className="mr-2 text-gray-500 flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{doc.name}</div>
                          <div className="text-xs text-gray-500">{doc.size}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteDocument(doc.id)}
                        className="text-red-500 hover:text-red-700 ml-2 p-1"
                        aria-label="Supprimer le document"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t p-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 mr-2"
          >
            Fermer
          </button>
          <button
            onClick={soumettreFormulaire}
            disabled={enChargement}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
          >
            {enChargement ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}