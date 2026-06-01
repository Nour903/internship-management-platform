import { useState, useCallback, useRef } from "react";
import Sidebar from "../components/Sidebar";


import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';

// Set the worker path
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

import { sampleTags } from "../data/tagData";

const Tag = ({ tag, onRemove }) => (
  <div className="bg-gradient-to-r from-blue-50 to-blue-100 text-blue-800 px-3 py-1.5 rounded-full flex items-center gap-1 group transition-all duration-200 hover:from-blue-100 hover:to-blue-200">
    <span className="text-sm font-medium">{tag}</span>
    <button
      onClick={() => onRemove(tag)}
      className="text-blue-500 hover:text-blue-700 transition-colors text-lg leading-none"
      aria-label={`Supprimer ${tag}`}
    >
      &times;
    </button>
  </div>
);

const SuggestionsList = ({ suggestions, onSelect, highlightedIndex }) => (
  <ul 
    className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-xl max-h-60 overflow-y-auto transition-all duration-200"
    role="listbox"
  >
    {suggestions.map((tag, index) => (
      <li
        key={tag}
        role="option"
        aria-selected={index === highlightedIndex}
        className={`p-3 cursor-pointer transition-colors ${
          index === highlightedIndex 
            ? 'bg-blue-100 text-blue-800' 
            : 'hover:bg-gray-50 text-gray-800'
        }`}
        onClick={() => onSelect(tag)}
      >
        <div className="flex items-center">
          <svg className="w-4 h-4 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span className="text-sm font-medium">{tag}</span>
        </div>
      </li>
    ))}
  </ul>
);

const extractTextFromFile = async (file) => {
  if (!file) return "";

  if (file.type === 'application/pdf') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

      let textContent = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const text = await page.getTextContent();
        const pageText = text.items.map(item => item.str).join(' ');
        textContent += pageText + '\n';
      }

      return textContent;
    } catch (error) {
      console.error("PDF extraction error:", error);
      return `[Could not extract PDF content: ${file.name}]`;
    }
  }

  // DOCX extraction
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    try {
      const { default: mammoth } = await import('mammoth');
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value;
    } catch (error) {
      console.error("DOCX extraction error:", error);
      return `[Could not extract DOCX content: ${file.name}]`;
    }
  }

  return `[Unsupported file type: ${file.name}]`;
};

const cleanCVText = (text) => {
  if (!text || text.startsWith('[')) return ""; // Skip if extraction failed
  
  // Basic cleaning while preserving French characters
  return text
    .replace(/[^\w\sàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ.,;:-]/g, ' ') 
    .replace(/\s+/g, ' ') // Multiple spaces to single
    .substring(0, 1500); // Limit length
};

const FileUpload = ({ file, onFileChange, onTextExtracted }) => {
  const fileInputRef = useRef(null);

  const handleFileChange = async (selectedFile) => {
    if (!selectedFile) {
      onFileChange(null);
      onTextExtracted("");
      return;
    }
  
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    
    if (!validTypes.includes(selectedFile.type)) {
      alert('Veuillez uploader un fichier PDF ou Word (DOCX)');
      return;
    }
  
    onFileChange(selectedFile);
    const extractedText = await extractTextFromFile(selectedFile);
    onTextExtracted(extractedText);
  };
  
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700 mb-1">
        CV (Optionnel)
      </label>
      <div 
        className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-blue-500 transition-colors"
        onClick={() => fileInputRef.current.click()}
      >
        {file ? (
          <div className="flex items-center justify-between bg-blue-50 p-3 rounded-lg">
            <div className="flex items-center truncate">
              <svg className="w-5 h-5 mr-3 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              <span className="text-sm font-medium truncate">{file.name}</span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleFileChange(null);
              }}
              className="text-gray-500 hover:text-red-500 ml-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
            <p className="text-sm text-gray-600">
              <span className="font-medium text-blue-600">Cliquez pour uploader</span> ou glissez-déposez
            </p>
            <p className="text-xs text-gray-500">PDF ou Word jusqu'à 5MB</p>
          </div>
        )}
      </div>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files[0])}
        accept=".pdf,.doc,.docx"
      />
    </div>
  );
};

const ProjectSuggestion = ({ title, description, technologies, difficulty }) => {
  const difficultyColors = {
    'Débutant': 'bg-green-100 text-green-800',
    'Intermédiaire': 'bg-yellow-100 text-yellow-800',
    'Avancé': 'bg-red-100 text-red-800'
  };

  return (
    <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
      <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-3">{description}</p>
      <div className="flex flex-wrap gap-2 mb-3">
        {technologies.split(',').map(tech => (
          <span key={tech.trim()} className="bg-blue-50 text-blue-700 px-2 py-1 rounded text-xs">
            {tech.trim()}
          </span>
        ))}
      </div>
      <div className="flex justify-end">
        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${difficultyColors[difficulty] || 'bg-gray-100 text-gray-800'}`}>
          {difficulty}
        </span>
      </div>
    </div>
  );
};

export default function TagSystem() {
  const [tags, setTags] = useState([]);
  const [input, setInput] = useState("");
  const [file, setFile] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState(null);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);
  const [cvText, setCvText] = useState("");

  const filteredSuggestions = sampleTags
  .filter(tag => !tags.includes(tag))
  .sort((a, b) => {
    const inputLower = input.toLowerCase();
    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    
    // Exact match comes first
    if (aLower === inputLower) return -1;
    if (bLower === inputLower) return 1;
    
    // Then starts with matches
    const aStartsWith = aLower.startsWith(inputLower);
    const bStartsWith = bLower.startsWith(inputLower);
    if (aStartsWith && !bStartsWith) return -1;
    if (!aStartsWith && bStartsWith) return 1;
    
    // Then contains matches
    const aIncludes = aLower.includes(inputLower);
    const bIncludes = bLower.includes(inputLower);
    if (aIncludes && !bIncludes) return -1;
    if (!aIncludes && bIncludes) return 1;
    
    // Finally alphabetical
    return a.localeCompare(b);
  });

  const addTag = useCallback((tag) => {
    if (tag && !tags.includes(tag)) {
      setTags(prev => [...prev, tag]);
      setInput("");
      inputRef.current.focus();
    }
  }, [tags]);

  const removeTag = useCallback((tagToRemove) => {
    setTags(prev => prev.filter(tag => tag !== tagToRemove));
    inputRef.current.focus();
  }, []);

  const resetForm = () => {
    setTags([]);
    setInput("");
    setFile(null);
    setCvText("");
    setSuggestions(null);
    setError(null);
    setIsLoading(false);
    if (inputRef.current) inputRef.current.focus();
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInput(value);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && input.trim()) {
      
      addTag(input.trim());
    }
    
   
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.min(prev + 1, filteredSuggestions.length - 1));
    }
  
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, -1));
    }
  
    if (e.key === 'Backspace' && input === '' && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const handleGenerate = async () => {
    if (tags.length === 0) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      
      const response = await fetch('http://localhost:5000/api/inspo/generate-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tags,
          cvText: cvText ? cleanCVText(cvText) : "non fourni"
        }),
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const data = await response.json();
      setSuggestions(data.suggestions);
    } catch (err) {
      console.error('Error generating suggestions:', err);
      setError("Une erreur s'est produite lors de la génération des suggestions.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 p-6 md:p-8 lg:ml-64">
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">Générateur d'Inspiration</h1>
          <p className="text-gray-600 max-w-2xl">
            Besoin d'idées de projets ? Laissez l'IA vous inspirer en fonction de vos compétences et expérience !
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left Panel - Form */}
          <div className="lg:w-1/2 bg-white rounded-xl shadow-sm p-6 md:p-8 space-y-8">
            <div>
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900 mb-3">Compétences du Stagiaire*</h2>
              <button
                onClick={resetForm}
                className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors duration-200"
                title="Reset form"
              >
                <svg 
                  className="w-5 h-5" 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" 
                  />
                </svg>
              </button>
            </div>
              <p className="text-sm text-gray-500 mb-4">
                Recherchez et ajoutez des compétences pertinentes pour générer des suggestions de projets personnalisées
              </p>
              
              <div className="relative mb-4">
                <input
                  ref={inputRef}
                  id="tag-input"
                  type="text"
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="ex. React, Python, Machine Learning..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                  aria-autocomplete="list"
                  aria-controls="suggestions-list"
                  autoComplete="off"
                />
                
                {input && filteredSuggestions.length > 0 && (
                  <SuggestionsList
                    suggestions={filteredSuggestions}
                    onSelect={addTag}
                    highlightedIndex={highlightedIndex}
                  />
                )}
              </div>

              <div className={`flex flex-wrap gap-2 min-h-12 ${tags.length === 0 ? 'items-center justify-center py-2 bg-gray-50 rounded-lg' : ''}`}>
                {tags.length > 0 ? (
                  tags.map(tag => (
                    <Tag key={tag} tag={tag} onRemove={removeTag} />
                  ))
                ) : (
                  <span className="text-sm text-gray-400">Aucune compétence ajoutée</span>
                )}
              </div>
            </div>

            <div className="pt-6 border-t border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 mb-3">Téléverser un CV</h2>
              <p className="text-sm text-gray-500 mb-4">
                Pour des suggestions plus précises, téléversez le CV du stagiaire
              </p>
              <FileUpload 
                file={file} 
                onFileChange={setFile} 
                onTextExtracted={setCvText}
              />
                {cvText && (
                  <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200 max-h-60 overflow-y-auto">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">Extracted CV Text Preview:</h3>
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap">
                      {cvText}
                    </pre>
                    <p className="text-xs text-gray-500 mt-1">
                      ({cvText.length} characters)
                    </p>
                  </div>
                )}
            </div>

            <div className="pt-4">
              <button 
                onClick={handleGenerate}
                className={`w-full py-3 px-6 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold rounded-lg shadow-md transition-all duration-200 transform hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center ${
                  isLoading ? 'opacity-75' : ''
                }`}
                disabled={tags.length === 0 || isLoading}
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Génération en cours...
                  </>
                ) : (
                  <>
                    Générer des Suggestions
                    <svg className="w-4 h-4 ml-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </>
                )}
              </button>
            </div>

            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Panel - Results */}
          <div className="lg:w-1/2 bg-white rounded-xl shadow-sm p-6 md:p-8">
            <h2 className="text-xl font-bold text-gray-900 mb-6">Suggestions de Projets</h2>
            
            {suggestions ? (
              <div className="space-y-4">
                <button
                  onClick={handleGenerate}
                  disabled={isLoading}
                  className="flex items-center text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-1 h-4 w-4 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Génération...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Regénérer
                    </>
                  )}
                </button>
                {suggestions.length > 0 ? (
                  suggestions.map((suggestion, index) => (
                    <ProjectSuggestion
                      key={index}
                      title={suggestion.title}
                      description={suggestion.description}
                      technologies={suggestion.technologies}
                      difficulty={suggestion.difficulty}
                    />
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Aucune suggestion générée. Essayez avec d'autres compétences.
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                <svg className="w-16 h-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                <h3 className="text-lg font-medium text-gray-500 mb-1">Aucune suggestion pour le moment</h3>
                <p className="text-sm text-gray-400">
                  Ajoutez des compétences et cliquez sur "Générer des Suggestions" pour voir les idées de projets
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}