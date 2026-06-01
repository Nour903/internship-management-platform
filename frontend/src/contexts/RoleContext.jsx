/*export const RoleProvider = ({ children }) => {
  const [role, setRole] = useState(() => {
    // Initialize from localStorage
    return localStorage.getItem('userRole') || null;
  });

  const updateRole = (newRole) => {
    localStorage.setItem('userRole', newRole); // Persist role
    setRole(newRole);
  };

  return (
    <RoleContext.Provider value={{ role, setRole: updateRole }}>
      {children}
    </RoleContext.Provider>
  );
};*/