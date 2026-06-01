import { useState, useEffect } from 'react';
import { domainChecklists } from '../data/checklistData';

const useChecklist = (initialDomain) => {
  const [checklist, setChecklist] = useState([]);

  useEffect(() => {
    setChecklist(domainChecklists[initialDomain] || []);
  }, [initialDomain]);

  return {
    checklist,
    domainChecklists,
    setChecklist
  };
};

export default useChecklist;