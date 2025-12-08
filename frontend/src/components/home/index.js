import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios'; // Import axios
import { useAuth } from '../../context/AuthContext';// Check this path matches your project structure

const Home = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalModules: 0,
    avgScore: 0,
    studyTime: 0,
    rank: "Novice"
  });
  const [loading, setLoading] = useState(true);

  // --- FETCH REAL DATA ---
  useEffect(() => {
    if (user) {
      const fetchStats = async () => {
        try {
          const token = localStorage.getItem('token');
          const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
          
          const res = await axios.get(`${apiUrl}/api/docs`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          const docs = res.data;
          
          // 1. Modules Completed
          const totalModules = docs.length;

          // 2. Average Score Calculation
          const scoredDocs = docs.filter(d => d.quizScore !== null && d.quizScore !== undefined);
          const totalScore = scoredDocs.reduce((acc, curr) => acc + curr.quizScore, 0);
          const avgScore = scoredDocs.length > 0 ? Math.round(totalScore / scoredDocs.length) : 0;

          // 3. Estimated Study Time (e.g., 30 mins per module + 15 mins per quiz taken)
          const totalMinutes = (totalModules * 30) + (scoredDocs.length * 15);
          const studyHours = Math.round(totalMinutes / 60);

          // 4. Rank Logic
          let rank = "Novice";
          if (totalModules > 5) rank = "Scholar";
          if (totalModules > 10 && avgScore > 80) rank = "Master";
          if (totalModules > 20) rank = "Grandmaster";

          setStats({
            totalModules,
            avgScore,
            studyTime: studyHours,
            rank
          });
          setLoading(false);

        } catch (err) {
          console.error("Error loading stats:", err);
          setLoading(false);
        }
      };

      fetchStats();
    }
  }, [user]);

  // ------------------------------------------------------------------
  // 1. GUEST VIEW
  // ------------------------------------------------------------------
  if (!user) {
    return (
      <div className="container text-center mt-5 pt-5">
        <div className="jumbotron bg-light p-5 rounded shadow-sm">
          <h1 className="display-4 fw-bold">Welcome to TestBuddy 🎓</h1>
          <p className="lead mt-3">
            Your AI-powered study companion. Upload your syllabus, get summaries, and take quizzes instantly.
          </p>
          <div className="d-flex justify-content-center gap-3 mt-4">
            <Link to="/register"><button className="btn btn-dark btn-lg px-4">Get Started</button></Link>
            <Link to="/login"><button className="btn btn-outline-secondary btn-lg px-4">Login</button></Link>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 2. USER DASHBOARD
  // ------------------------------------------------------------------
  return (
    <div className="container py-4">
      
      {/* Welcome Banner */}
      <div className="p-4 mb-4 bg-primary bg-opacity-10 rounded-3 d-flex justify-content-between align-items-center animate__animated animate__fadeIn">
        <div>
          <h2 className="fw-bold text-dark">Welcome back, {user?.name || "Scholar"}!</h2>
          <p className="text-muted mb-0">You have completed {stats.totalModules} modules so far. Keep it up!</p>
        </div>
        <div className="d-none d-md-block">
            <i className="bi bi-mortarboard-fill text-primary" style={{ fontSize: '4rem', opacity: 0.8 }}></i>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="row g-3 mb-4">
        <StatCard 
          title="Modules Created" 
          value={stats.totalModules} 
          subtext="Total Uploads" 
          subtextClass="text-muted"
          icon="bi-book" 
          iconColor="text-primary" 
          bgIcon="bg-primary bg-opacity-10"
        />
        <StatCard 
          title="Average Quiz Score" 
          value={`${stats.avgScore}%`} 
          subtext={stats.avgScore >= 80 ? "Excellent!" : "Keep practicing"} 
          subtextClass={stats.avgScore >= 80 ? "text-success" : "text-warning"}
          icon="bi-trophy" 
          iconColor="text-success" 
          bgIcon="bg-success bg-opacity-10"
        />
        <StatCard 
          title="Est. Study Time" 
          value={`${stats.studyTime}h`} 
          subtext="Based on activity" 
          subtextClass="text-info"
          icon="bi-clock" 
          iconColor="text-info" 
          bgIcon="bg-info bg-opacity-10"
        />
        <StatCard 
          title="Current Rank" 
          value={stats.rank} 
          subtext="Level Up!" 
          subtextClass="text-danger"
          icon="bi-award" 
          iconColor="text-danger" 
          bgIcon="bg-danger bg-opacity-10"
        />
      </div>

      {/* Main Content Area */}
      <div className="row g-4">
        
        {/* Left Column: Quick Actions */}
        <div className="col-lg-8">
          <h5 className="fw-bold mb-3"><i className="bi bi-lightning-charge me-2"></i>Quick Actions</h5>
          
          <div className="row g-3">
             <div className="col-md-6">
                <Link to="/upload" className="text-decoration-none">
                    <div className="card h-100 border-0 shadow-sm hover-shadow p-3 text-center">
                        <div className="mb-2 text-primary"><i className="bi bi-cloud-upload fs-1"></i></div>
                        <h6 className="fw-bold text-dark">Upload New PDF</h6>
                        <p className="text-muted small mb-0">Generate summary & quiz</p>
                    </div>
                </Link>
             </div>
             <div className="col-md-6">
                <Link to="/tests" className="text-decoration-none">
                    <div className="card h-100 border-0 shadow-sm hover-shadow p-3 text-center">
                        <div className="mb-2 text-success"><i className="bi bi-pencil-square fs-1"></i></div>
                        <h6 className="fw-bold text-dark">Take a Quiz</h6>
                        <p className="text-muted small mb-0">Test your knowledge</p>
                    </div>
                </Link>
             </div>
          </div>

          <div className="card border-0 shadow-sm p-4 mt-4 bg-dark text-white rounded-3">
            <div className="d-flex align-items-center justify-content-between">
                <div>
                    <h5 className="fw-bold mb-1">Ready for a challenge?</h5>
                    <p className="mb-0 opacity-75">Take a mock test from your latest module.</p>
                </div>
                <Link to="/tests" className="btn btn-light fw-bold rounded-pill px-4">Go to Tests</Link>
            </div>
          </div>
        </div>

        {/* Right Column: Tips */}
        <div className="col-lg-4">
          <h5 className="fw-bold mb-3"><i className="bi bi-lightbulb me-2"></i>Study Tips</h5>
          <div className="card border-0 shadow-sm">
            <ul className="list-group list-group-flush rounded-3">
              <li className="list-group-item border-0 py-3">
                <div className="d-flex">
                    <i className="bi bi-check-circle-fill text-success me-3 mt-1"></i>
                    <div>
                        <h6 className="fw-semibold mb-0">Review Summaries</h6>
                        <small className="text-muted">Read the AI summary before the full text.</small>
                    </div>
                </div>
              </li>
              <li className="list-group-item border-0 py-3">
                <div className="d-flex">
                    <i className="bi bi-check-circle-fill text-success me-3 mt-1"></i>
                    <div>
                        <h6 className="fw-semibold mb-0">Take Quizzes Daily</h6>
                        <small className="text-muted">Testing yourself boosts retention by 40%.</small>
                    </div>
                </div>
              </li>
              <li className="list-group-item border-0 py-3">
                <div className="d-flex">
                    <i className="bi bi-check-circle-fill text-success me-3 mt-1"></i>
                    <div>
                        <h6 className="fw-semibold mb-0">Space it Out</h6>
                        <small className="text-muted">Study in short, focused bursts.</small>
                    </div>
                </div>
              </li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
};

// --- Helper Components ---
const StatCard = ({ title, value, subtext, subtextClass, icon, iconColor, bgIcon }) => (
  <div className="col-md-3">
    <div className="card border-0 shadow-sm p-3 h-100">
      <div className="d-flex justify-content-between align-items-start">
        <div>
          <p className="text-muted mb-1 small text-uppercase fw-bold">{title}</p>
          <h3 className="fw-bold mb-1">{loading ? "..." : value}</h3>
          <small className={`${subtextClass} fw-medium`} style={{ fontSize: '0.8rem'}}>
            {subtext}
          </small>
        </div>
        <div className={`p-2 rounded-3 ${bgIcon} ${iconColor} d-flex align-items-center justify-content-center`} style={{ width: '45px', height: '45px'}}>
          <i className={`bi ${icon} fs-4`}></i>
        </div>
      </div>
    </div>
  </div>
);

// Define loading state globally for the helper if needed, or pass it as prop
let loading = false; 

export default Home;