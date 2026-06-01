import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate(); 
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const token = searchParams.get("token");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("http://localhost:5000/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to reset password");
      }

      setSuccess("Votre mot de passe a été réinitialisé avec succès!");
      
      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate("/"); // Redirect to login page
      }, 3000);
      
    } catch (err) {
      setError(err.message || "Une erreur est survenue");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-blue-100 font-sans min-h-screen flex flex-col items-center justify-center py-6 px-4">
      <div className="max-w-md w-full">
        <div className="p-8 rounded-2xl bg-white shadow">
          <h2 className="text-gray-800 text-center text-2xl font-bold">
            Réinitialiser votre mot de passe
          </h2>
          {error && (
            <div className="mt-4 p-2 bg-red-100 text-red-700 rounded-md">
              {error}
            </div>
          )}
          {success && (
            <div className="mt-4 p-2 bg-green-100 text-green-700 rounded-md">
              {success}
            </div>
          )}
          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="text-gray-800 text-sm mb-2 block">
                Nouveau mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-gray-800 text-sm border border-gray-300 px-4 py-3 rounded-md outline-blue-600"
                placeholder="Entrer votre nouveau mot de passe"
                required
                minLength="6"
              />
            </div>
            <div>
              <label className="text-gray-800 text-sm mb-2 block">
                Confirmer le mot de passe
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full text-gray-800 text-sm border border-gray-300 px-4 py-3 rounded-md outline-blue-600"
                placeholder="Confirmer votre mot de passe"
                required
                minLength="6"
              />
            </div>

            <div className="!mt-8">
              <button
                type="submit"
                disabled={loading || !token}
                className="w-full py-3 px-4 text-sm tracking-wide rounded-lg text-white bg-blue-600 hover:bg-blue-700 hover:cursor-pointer focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Traitement..." : "Réinitialiser"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;