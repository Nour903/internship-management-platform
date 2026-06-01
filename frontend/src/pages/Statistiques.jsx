import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  PieChart, Pie, Cell, Tooltip, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  ResponsiveContainer 
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import Sidebar from "../components/Sidebar";
import { 
  FaChartLine, FaLaptopCode, FaGraduationCap, 
  FaUniversity, FaInfoCircle, FaUsers, FaCalendarAlt 
} from 'react-icons/fa';

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#8B5CF6', '#EF4444'];

const processData = (internships) => {
  if (!internships || internships.length === 0) {
    return {
      domains: [],
      educationLevels: [],
      branches: [],
      stageTypes: [],
      internshipTypes: [{ type: 'Binôme', count: 0 }, { type: 'Individuel', count: 0 }],
      durationStats: {
        average: 0,
        distribution: [],
      },
      totalInterns: 0,
      totalInternships: 0,
    };
  }

  const domains = {};
  const educationLevels = {};
  const branches = {};
  const stageTypes = {};
  const internshipTypes = { 'Binôme': 0, 'Individuel': 0 };
  let totalDuration = 0;
  const durationDistribution = {};

  internships.forEach(internship => {
    if (internship.domain) {
      domains[internship.domain] = (domains[internship.domain] || 0) + 1;
    }

    if (internship.stageType) {
      stageTypes[internship.stageType] = (stageTypes[internship.stageType] || 0) + 1;
    }

    if (internship.type === 'binome') {
      internshipTypes['Binôme'] += 1;
    } else {
      internshipTypes['Individuel'] += 1;
    }

    if (internship.duration?.start && internship.duration?.end) {
      const start = new Date(internship.duration.start);
      const end = new Date(internship.duration.end);
      const months = (end.getMonth() - start.getMonth()) + 
                    (12 * (end.getFullYear() - start.getFullYear()));
      totalDuration += months;
      
      const interval = Math.ceil(months / 3) * 3;
      durationDistribution[interval] = (durationDistribution[interval] || 0) + 1;
    }

    internship.interns?.forEach(intern => {
      if (intern.universityType) {
        educationLevels[intern.universityType] = (educationLevels[intern.universityType] || 0) + 1;
      }

      if (intern.branch) {
        branches[intern.branch] = (branches[intern.branch] || 0) + 1;
      }
    });
  });

  const totalEducation = Object.values(educationLevels).reduce((a, b) => a + b, 0);
  const totalInterns = internships.reduce((sum, i) => sum + (i.interns?.length || 0), 0);

  return {
    domains: Object.entries(domains).map(([name, count]) => ({ 
      name, 
      count, 
      percent: internships.length ? ((count / internships.length) * 100).toFixed(1) : 0 
    }))
      .sort((a, b) => b.count - a.count).slice(0, 5),
    educationLevels: Object.entries(educationLevels).map(([level, count]) => ({ 
      level, 
      count,
      percent: totalEducation ? ((count / totalEducation) * 100).toFixed(1) : 0
    }))
      .sort((a, b) => b.count - a.count),
    branches: Object.entries(branches).map(([branch, count]) => ({ 
      branch, 
      count, 
      percent: totalInterns ? ((count / totalInterns) * 100).toFixed(1) : 0 
    }))
      .sort((a, b) => b.count - a.count).slice(0, 5),
    stageTypes: Object.entries(stageTypes).map(([type, count]) => ({ type, count })),
    internshipTypes: Object.entries(internshipTypes).map(([type, count]) => ({ type, count })),
    durationStats: {
      average: internships.length ? (totalDuration / internships.length).toFixed(1) : 0,
      distribution: Object.entries(durationDistribution)
        .map(([months, count]) => ({ months: `${months} mois`, count }))
        .sort((a, b) => parseInt(a.months) - parseInt(b.months))
    },
    totalInterns,
    totalInternships: internships.length
  };
};

const TimeFilterButtons = ({ activeFilter, setActiveFilter }) => {
  const filters = [
    { label: '1M', value: 1 },
    { label: '3M', value: 3 },
    { label: '6M', value: 6 },
    { label: '9M', value: 9 },
    { label: '12M', value: 12 }
  ];

  return (
    <div className="flex justify-end space-x-2 mb-6">
      {filters.map(filter => (
        <button
          key={filter.value}
          onClick={() => setActiveFilter(filter.value)}
          className={`px-3 py-1 text-sm rounded-md transition-colors ${
            activeFilter === filter.value
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white p-3 shadow-md rounded-md border border-gray-200">
        <p className="font-medium">{data.name || data.type || data.level || data.branch || label}</p>
        <p>{payload[0].value} {payload[0].value === 1 ? 'stage' : 'stages'}</p>
        {data.percent && <p>{data.percent}% du total</p>}
      </div>
    );
  }
  return null;
};

export default function Statistiques() {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeFilter, setTimeFilter] = useState(3);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/internships/my-internships', {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) throw new Error('Échec de la récupération des données');
        
        const data = await response.json();
        const processed = processData(data);
        setStats(processed);
        setError(null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token]);

  if (loading) return <div className="p-8 text-center">Chargement des statistiques...</div>;
  if (error) return <div className="p-8 text-center text-red-600">Erreur: {error}</div>;

  if (stats.totalInternships === 0) {
    return (
      <div className="flex-1 p-6 lg:p-8 ml-0 lg:ml-64 bg-gray-50 min-h-screen">
        <Sidebar />
        <motion.div initial="hidden" animate="visible" variants={cardVariants}>
          <h1 className="text-2xl font-semibold text-gray-800">
            <FaInfoCircle className="inline-block mr-2 text-blue-600" />
            Statistiques des Stagiaires
          </h1>
          <div className="mt-6 p-6 bg-white border border-gray-200 rounded-lg shadow-sm text-center">
            <p className="text-gray-600">
              Aucune donnée de stage disponible pour le moment. Commencez par ajouter des stages pour voir des statistiques détaillées !
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 lg:p-8 ml-0 lg:ml-64 bg-gray-50 min-h-screen">
      <Sidebar />
      
      <div className="flex justify-between items-center mb-6">
        <motion.div initial="hidden" animate="visible" variants={cardVariants}>
          <h1 className="text-2xl font-semibold text-gray-800">
            <FaInfoCircle className="inline-block mr-2 text-blue-600" />
            Statistiques des Stagiaires
          </h1>
        </motion.div>
        <TimeFilterButtons activeFilter={timeFilter} setActiveFilter={setTimeFilter} />
      </div>

      {/* Summary Section */}
      <motion.div initial="hidden" animate="visible" variants={cardVariants}>
        <div className="mb-8 bg-white border border-gray-200 p-6 rounded-lg shadow-sm">
          <div className="flex flex-col space-y-4">
            <h2 className="text-xl font-semibold text-gray-800">Aperçu Général</h2>
            <div className="bg-blue-50 p-4 rounded-md border-l-4 border-blue-600">
              <p className="text-gray-700 text-sm leading-relaxed">
                {stats.domains.length > 0 ? (
                  <>
                    Un total de <strong>{stats.totalInternships}</strong> stages ont été enregistrés, impliquant <strong>{stats.totalInterns}</strong> stagiaires. Les domaines les plus représentés sont <strong>{stats.domains[0].name}</strong> (<strong>{stats.domains[0].count}</strong> stages) et <strong>{stats.domains[1]?.name || 'N/A'}</strong> (<strong>{stats.domains[1]?.count || 0}</strong> stages). La durée moyenne d’un stage est de <strong>{stats.durationStats.average}</strong> mois, avec une répartition entre <strong>{stats.internshipTypes[0].type}</strong> (<strong>{stats.internshipTypes[0].count}</strong> stages) et <strong>{stats.internshipTypes[1].type}</strong> (<strong>{stats.internshipTypes[1].count}</strong> stages).
                  </>
                ) : (
                  'Aucune statistique détaillée disponible pour le moment.'
                )}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Domaines Pie Chart */}
        <motion.div variants={cardVariants} className="bg-white p-5 rounded-xl shadow-lg">
          <div className="flex items-center mb-4 space-x-3">
            <div className="p-2 bg-emerald-100 rounded-lg">
              <FaLaptopCode className="text-emerald-600 text-xl" />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Top 5 Domaines</h2>
          </div>
          <div className="h-48">
            {stats.domains.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.domains}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="count"
                  >
                    {stats.domains.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                Aucun domaine disponible
              </div>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {stats.domains.length > 0 ? (
              stats.domains.map((domain, index) => (
                <div key={domain.name} className="flex items-center">
                  <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-sm text-gray-600 flex-1">{domain.name}</span>
                  <span className="text-sm font-medium">{domain.percent}%</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500">Aucun domaine à afficher</p>
            )}
          </div>
        </motion.div>

        {/* Branches Pie Chart */}
        <motion.div variants={cardVariants} className="bg-white p-5 rounded-xl shadow-lg">
          <div className="flex items-center mb-4 space-x-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <FaGraduationCap className="text-orange-600 text-xl" />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Top 5 Branches</h2>
          </div>
          <div className="h-48">
            {stats.branches.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.branches}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="count"
                  >
                    {stats.branches.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                Aucune branche disponible
              </div>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {stats.branches.length > 0 ? (
              stats.branches.map((branch, index) => (
                <div key={branch.branch} className="flex items-center">
                  <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-sm text-gray-600 flex-1">{branch.branch}</span>
                  <span className="text-sm font-medium">{branch.percent}%</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500">Aucune branche à afficher</p>
            )}
          </div>
        </motion.div>

        {/* University Types Pie Chart */}
        <motion.div variants={cardVariants} className="bg-white p-5 rounded-xl shadow-lg">
          <div className="flex items-center mb-4 space-x-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <FaUniversity className="text-purple-600 text-xl" />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Types d'Universités</h2>
          </div>
          <div className="h-48">
            {stats.educationLevels.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.educationLevels}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="count"
                  >
                    {stats.educationLevels.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                Aucun type d'université disponible
              </div>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {stats.educationLevels.length > 0 ? (
              stats.educationLevels.map((level, index) => (
                <div key={level.level} className="flex items-center">
                  <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-sm text-gray-600 flex-1">{level.level}</span>
                  <span className="text-sm font-medium">{level.percent}%</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500">Aucun type d'université à afficher</p>
            )}
          </div>
        </motion.div>

        {/* Stage Types Horizontal Bar Chart */}
        <motion.div variants={cardVariants} className="bg-white p-5 rounded-xl shadow-lg">
          <div className="flex items-center mb-4 space-x-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FaChartLine className="text-blue-600 text-xl" />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Types de Stage</h2>
          </div>
          <div className="h-48">
            {stats.stageTypes.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={stats.stageTypes}
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" />
                  <YAxis 
                    dataKey="type" 
                    type="category" 
                    width={80}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar 
                    dataKey="count" 
                    fill="#3B82F6" 
                    radius={[0, 4, 4, 0]}
                    name="Nombre de stages"
                  >
                    {stats.stageTypes.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={COLORS[index % COLORS.length]} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                Aucun type de stage disponible
              </div>
            )}
          </div>
        </motion.div>

        {/* Internship Types */}
        <motion.div variants={cardVariants} className="bg-white p-5 rounded-xl shadow-lg">
          <div className="flex items-center mb-4 space-x-3">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <FaUsers className="text-indigo-600 text-xl" />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Répartition des Stagiaires</h2>
          </div>
          <div className="h-48">
            {stats.internshipTypes.some(type => type.count > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.internshipTypes}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="count"
                  >
                    {stats.internshipTypes.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                Aucune répartition disponible
              </div>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {stats.internshipTypes.map((type, index) => (
              <div key={type.type} className="flex items-center">
                <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="text-sm text-gray-600 flex-1">{type.type}</span>
                <span className="text-sm font-medium">
                  {stats.totalInternships ? Math.round((type.count / stats.totalInternships) * 100) : 0}%
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Duration Stats */}
        <motion.div variants={cardVariants} className="bg-white p-5 rounded-xl shadow-lg">
          <div className="flex items-center mb-4 space-x-3">
            <div className="p-2 bg-amber-100 rounded-lg">
              <FaCalendarAlt className="text-amber-600 text-xl" />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Durée des Stages</h2>
          </div>
          <div className="flex flex-col h-48">
            <div className="flex-1 space-y-3">
              {stats.durationStats.distribution.length > 0 ? (
                stats.durationStats.distribution.map(({ months, count }) => (
                  <div key={months} className="flex items-center justify-between">
                    <span className="text-gray-600 text-sm">{months}</span>
                    <div className="flex items-center space-x-2 w-1/2">
                      <span className="text-blue-600 font-semibold text-sm">{count}</span>
                      <div className="flex-1 h-2 bg-gray-200 rounded-full">
                        <div 
                          className="h-full bg-amber-500 rounded-full" 
                          style={{ width: `${(count / Math.max(...stats.durationStats.distribution.map(d => d.count))) * 100}%` }} 
                        />
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-full flex items-center justify-center text-gray-500">
                  Aucune donnée de durée disponible
                </div>
              )}
            </div>
            <div className="pt-3 mt-auto border-t border-gray-100">
              <p className="text-lg font-bold text-gray-800 text-center">
                Moyenne: {stats.durationStats.average} mois
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}