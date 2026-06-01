import { useEffect, useState } from "react";
import { FiFileText, FiFilePlus, FiX, FiStar, FiCheck } from "react-icons/fi";
import { useAuth } from "../contexts/AuthContext";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export default function Documents({ isOpen, onClose, internshipId, userRole }) {
  const { token } = useAuth();
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [internshipData, setInternshipData] = useState(null);
  const [ratings, setRatings] = useState({}); 
  const [activeRating, setActiveRating] = useState(null); 

  const formatDate = (dateString) => {
    if (!dateString) return "Non spécifié";
    return new Date(dateString).toLocaleDateString("fr-FR");
  };

  useEffect(() => {
    if (!isOpen || !internshipId) {
      setIsLoading(false);
      setError("Internship ID is missing");
      return;
    }

    setError(null);

    const fetchInternshipDetails = async () => {
      try {
        const endpoint = userRole === 'admin' 
          ? 'http://localhost:5000/api/admin/internships' 
          : 'http://localhost:5000/api/internships/my-internships';
    
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include'
        });
    
        if (!response.ok) {
          throw new Error('Failed to fetch internship details');
        }
    
        const data = await response.json();
        const foundInternship = data.find(i => i._id === internshipId);
    
        if (!foundInternship) {
          throw new Error('Internship not found');
        }
    
        const intern = foundInternship.interns?.[0] || {};
    
        setInternshipData({
          name: intern.name || "Non spécifié",
          cin: intern.cin || "Non spécifié",
          startDate: formatDate(foundInternship.duration?.start),
          endDate: formatDate(foundInternship.duration?.end),
          order: foundInternship.order,
          interns: foundInternship.interns || [],
          type: foundInternship.type || "individual"
        });
    
        const files = foundInternship.uploadedDocuments?.map((file) => ({
          ...file,
          url: file.url.replace(/\\/g, "/"),
          // Initialize ratings from file data if available
          ratings: file.ratings || []
        })) || [];
        
        setUploadedFiles(files);
        
        // Initialize ratings state
        const ratingsMap = {};
        files.forEach(file => {
          if (file.ratings && file.ratings.length > 0) {
            ratingsMap[file._id] = {
              rating: file.ratings[0].value,
              comment: file.ratings[0].comment
            };
          }
        });
        setRatings(ratingsMap);
      } catch (error) {
        console.error("Error fetching internship details:", error);
        setError(error.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchInternshipDetails();
  }, [isOpen, internshipId, token, userRole]);

  const handleRateDocument = async (fileId) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const response = await fetch(`${API_URL}/api/internships/documents/${fileId}/rate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating: activeRating.rating,
          comment: activeRating.comment || ''
        })
      });
  
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to submit rating');
      }
  
      const result = await response.json();
      console.log('Rating result:', result);
      
      // Update both uploadedFiles and ratings states
      setUploadedFiles(prev => prev.map(file => 
        file._id === fileId ? { 
          ...file, 
          ratings: [{
            value: result.rating.value,
            comment: result.rating.comment,
            ratedBy: result.rating.ratedBy,
            ratedAt: result.rating.ratedAt
          }]
        } : file
      ));
      
      setRatings(prev => ({
        ...prev,
        [fileId]: {
          rating: result.rating.value,
          comment: result.rating.comment
        }
      }));
      
      setActiveRating(null);
      setError(null);
      
    } catch (error) {
      console.error('Rating error:', error);
      setError(error.message);
    }
  };

  const handleGenerateAttestation = async () => {
    if (!internshipData || !internshipData.interns || internshipData.interns.length === 0) {
      setError("Internship data is not available or incomplete");
      return;
    }
  
    try {
      // Fetch the PDF template
      const pdfUrl = "/attestationSotetel.pdf";
      const existingPdfBytes = await fetch(pdfUrl).then((res) => res.arrayBuffer());
      
      // Process each intern for binôme, or single intern for individual
      const internsToProcess = internshipData.type === 'binome' && internshipData.interns.length > 1 
        ? internshipData.interns 
        : [internshipData.interns[0]];
      
      for (const intern of internsToProcess) {
        // Load a fresh copy of the template for each intern
        const pdfDoc = await PDFDocument.load(existingPdfBytes);
        const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const firstPage = pdfDoc.getPages()[0];
  
        // Get current year
        const currentYear = new Date().getFullYear();
        
        // Create document number format (N°order/FOR/year)
        const docNumber = `N°${internshipData.order}/FOR/${currentYear}`;
  
        // Add document number to top left corner
        firstPage.drawText(docNumber, {
          x: 70,
          y: firstPage.getHeight() - 160,
          size: 10,
          color: rgb(0, 0, 0),
          font: helveticaFont,
        });
  
        // Text content - using the current intern's data
        const text1 = `Nous, soussignés, Société Tunisienne d'Entreprises de Télécommunications << SOTETEL >>, attestons que M./Mlle ${intern.name}, titulaire de la CIN N° ${intern.cin}, a suivi un stage auprès de notre société, et ce, durant la période allant du ${internshipData.startDate} au ${internshipData.endDate}.`;
        const text2 = `La présente attestation est délivrée à l'intéressé(e) sur sa demande pour servir et valoir ce que de droit.`;
  
        // Configuration
        const fontSize = 12;
        const lineHeight = 15;
        const maxWidth = 500;
        const x = 50;
        let y = 500;
  
        // Wrap text function
        const wrapText = (text, maxWidth, fontSize, font) => {
          if (!text || typeof text !== "string") return [];
          const words = text.split(" ");
          const lines = [];
          let currentLine = words[0];
  
          for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const testLine = `${currentLine} ${word}`;
            const testWidth = font.widthOfTextAtSize(testLine, fontSize);
            if (testWidth < maxWidth) {
              currentLine = testLine;
            } else {
              lines.push(currentLine);
              currentLine = word;
            }
          }
          lines.push(currentLine);
          return lines;
        };
  
        // Draw first paragraph
        const lines1 = wrapText(text1, maxWidth, fontSize, helveticaFont);
        if (lines1.length > 0) {
          lines1.forEach((line) => {
            firstPage.drawText(line, { x, y, size: fontSize, color: rgb(0, 0, 0), font: helveticaFont });
            y -= lineHeight;
          });
        }
  
        // Space between paragraphs
        y -= lineHeight;
  
        // Draw second paragraph
        const lines2 = wrapText(text2, maxWidth, fontSize, helveticaFont);
        if (lines2.length > 0) {
          lines2.forEach((line) => {
            firstPage.drawText(line, { x, y, size: fontSize, color: rgb(0, 0, 0), font: helveticaFont });
            y -= lineHeight;
          });
        }
  
        // Add Tunis date at bottom right
        const today = new Date();
        const formattedDate = `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`;
        const tunisText = `Tunis, le ${formattedDate}`;
  
        // Position date at bottom right
        const dateX = firstPage.getWidth() - 150; // Right-align
        const dateY = y - 50; // Position below second paragraph
  
        firstPage.drawText(tunisText, {
          x: dateX,
          y: dateY,
          size: fontSize,
          color: rgb(0, 0, 0),
          font: helveticaFont,
        });
  
        const filename = `Attestation_${intern.name.replace(/\s+/g, '_')}.pdf`;
        pdfDoc.setTitle(filename);
        pdfDoc.setAuthor("SOTETEL");
        pdfDoc.setSubject("Attestation de stage");

        // Generate and open in new window
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
            const newWindow = window.open(url, '_blank');
      
      
      try {
        if (newWindow) {
          newWindow.document.title = filename;
        }
      } catch (e) {
        console.log("Couldn't set window title:", e);
      }
  
        // Clean up memory after some time
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (error) {
      console.error("Error generating attestation:", error);
      setError("Failed to generate attestation");
    }
  };

  // If the modal is not open, don't render anything
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold">Documents</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-xl"
          >
            <FiX />
          </button>
        </div>

        {isLoading ? (
          <div className="text-center text-gray-500">Chargement des documents...</div>
        ) : error ? (
          <div className="text-center text-red-500">{error}</div>
        ) : uploadedFiles.length === 0 ? (
          <div className="text-center text-gray-500">Aucun document téléchargé.</div>
        ) : (
          <div className="space-y-4">
            {uploadedFiles.map((file) => (
              <div key={file._id} className="border rounded-lg p-3">
                <div 
                  className="flex items-center justify-between p-2 text-sm rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
                  onClick={() => window.open(file.url, '_blank')}
                  title="Cliquez pour ouvrir dans un nouvel onglet"
                >
                  <div className="flex items-center">
                    <FiFileText className="text-gray-400 mr-3 flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate text-gray-800">{file.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {file.date} · {file.size}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rating section */}
                <div className="mt-2">
                    {(file.ratings?.length > 0 || ratings[file._id]) ? (
                      <div className="text-sm">
                        <div className="flex items-center text-yellow-500">
                          {[...Array(5)].map((_, i) => (
                            <FiStar 
                              key={i} 
                              className={i < (file.ratings?.[0]?.value || ratings[file._id]?.rating || 0) ? "fill-current" : ""}
                            />
                          ))}
                          <span className="ml-1 text-gray-700">
                            {(file.ratings?.[0]?.value || ratings[file._id]?.rating || 0)}/5
                          </span>
                        </div>
                        {(file.ratings?.[0]?.comment || ratings[file._id]?.comment) && (
                          <p className="text-gray-600 mt-1">
                            "{file.ratings?.[0]?.comment || ratings[file._id]?.comment}"
                          </p>
                        )}
                      </div>
                    ) : (
                    activeRating?.fileId === file._id ? (
                      <div className="mt-2">
                        <div className="flex items-center mb-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => setActiveRating(prev => ({
                                ...prev,
                                rating: star
                              }))}
                              className={`text-xl ${star <= (activeRating.rating || 0) ? 'text-yellow-500 fill-current' : 'text-gray-300'}`}
                            >
                              <FiStar />
                            </button>
                          ))}
                        </div>
                        <textarea
                          placeholder="Commentaire (optionnel)"
                          className="w-full p-2 border rounded text-sm"
                          rows="2"
                          value={activeRating.comment || ''}
                          onChange={(e) => setActiveRating(prev => ({
                            ...prev,
                            comment: e.target.value
                          }))}
                        />
                        <div className="flex justify-end gap-2 mt-2">
                          <button
                            onClick={() => setActiveRating(null)}
                            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
                          >
                            Annuler
                          </button>
                          <button
                            onClick={() => handleRateDocument(file._id)}
                            className="px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 flex items-center gap-1"
                          >
                            <FiCheck size={14} /> Valider
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                      onClick={() => setActiveRating({
                        fileId: file._id,
                        rating: 0,
                        comment: ''
                      })}
                      className="text-xs text-blue-500 hover:text-blue-700 mt-1"
                    >
                      Noter ce document
                    </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <button 
          onClick={handleGenerateAttestation}
          className="w-full flex items-center justify-center gap-2 p-3 bg-blue-100 hover:bg-blue-200 text-blue-600 rounded-lg mt-4"
        >
          <FiFilePlus className="text-lg" />
          Génerer Attestation de Stage
        </button>
      </div>
    </div>
  );
}