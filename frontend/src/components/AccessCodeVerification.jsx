import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const AccessCodeVerification = () => {
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { token } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
  
    try {
      const response = await fetch('http://localhost:5000/api/internships/verify-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ accessCode })
      });
  
      const data = await response.json();
  
      if (!response.ok) {
        // Handle specific error codes differently
        if (data.code === 'INTERN_NOT_FOUND') {
          throw new Error('Problème avec votre compte stagiaire. Veuillez contacter l\'administrateur.');
        } else if (data.code === 'INVALID_ACCESS_CODE') {
          throw new Error(data.detail || 'Code d\'accès invalide ou vous n\'êtes pas associé à ce stage');
        }
        throw new Error(data.error || 'Erreur de vérification');
      }
  
      // If verification succeeds, navigate to dashboard
      navigate('/intern');
    } catch (err) {
      setError(err.message);
      // Clear the access code field on error
      setAccessCode('');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-blue-100 font-sans min-h-screen flex flex-col items-center justify-center py-6 px-4">
      <div className="max-w-md w-full">
        <div className="p-8 rounded-2xl bg-white shadow">
          <h2 className="text-gray-800 text-center text-2xl font-bold">Vérification du code d'accès</h2>
          <p className="text-gray-600 text-center mt-2">
            Veuillez entrer le code d'accès de votre stage
          </p>
          
          {error && (
            <div className="mt-4 p-2 bg-red-100 text-red-700 rounded-md">
              {error}
            </div>
          )}

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Code d'accès
              </label>
              <input
                type="text"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Entrez votre code d'accès"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Vérification...' : 'Vérifier'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AccessCodeVerification;