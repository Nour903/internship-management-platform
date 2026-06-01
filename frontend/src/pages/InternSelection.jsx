import { useState } from "react";
import { useNavigate } from "react-router-dom";

const InternSelection = () => {
  const [internshipType, setInternshipType] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const navigate = useNavigate();

  const handleContinue = () => {
    if (internshipType === "project-based" && projectCode.trim() === "") {
      alert("Please enter a project code.");
      return;
    }

    navigate("/intern");
  };

  return (
    <div>
      <h2>Select Internship Type</h2>
      <label>
        <input
          type="radio"
          value="project-based"
          checked={internshipType === "project-based"}
          onChange={() => setInternshipType("project-based")}
        />
        Project-Based
      </label>
      <label>
        <input
          type="radio"
          value="non-project"
          checked={internshipType === "non-project"}
          onChange={() => setInternshipType("non-project")}
        />
        Non-Project
      </label>

      {internshipType === "project-based" && (
        <input
          type="text"
          placeholder="Enter Project Code"
          value={projectCode}
          onChange={(e) => setProjectCode(e.target.value)}
        />
      )}

      <button onClick={handleContinue}>Continue</button>
    </div>
  );
};

export default InternSelection;
