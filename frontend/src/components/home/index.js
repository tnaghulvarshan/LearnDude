import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalModules: 0,
    totalChunks: 0,
    avgScore: 0,
    studyTime: 0,
    rank: "Novice"
  });
  const [latestDoc, setLatestDoc] = useState(null);
  const [loading, setLoading] = useState(true);

  // --- FETCH USER STATS ---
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
          const totalModules = docs.length;

          // Chunks indexed
          const totalChunks = docs.reduce((acc, curr) => acc + (curr.chunkCount || 0), 0);

          // Average Score Calculation
          const scoredDocs = docs.filter(d => d.quizScore !== null && d.quizScore !== undefined);
          const totalScore = scoredDocs.reduce((acc, curr) => acc + curr.quizScore, 0);
          const avgScore = scoredDocs.length > 0 ? Math.round(totalScore / scoredDocs.length) : 0;

          // Estimated Study Time (e.g. 30 mins per module + 15 mins per quiz taken)
          const totalMinutes = (totalModules * 30) + (scoredDocs.length * 15);
          const studyHours = Math.round(totalMinutes / 60);

          // Rank Logic
          let rank = "Novice";
          if (totalModules > 3) rank = "Scholar";
          if (totalModules > 8 && avgScore >= 75) rank = "Master";
          if (totalModules > 15 && avgScore >= 85) rank = "Grandmaster";

          setStats({
            totalModules,
            totalChunks,
            avgScore,
            studyTime: studyHours,
            rank
          });

          if (docs.length > 0) {
            setLatestDoc(docs[0]);
          }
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
        <div className="jumbotron bg-light p-5 rounded-4 shadow-sm border">
          <div className="mb-3 text-primary">
            <i className="bi bi-mortarboard-fill" style={{ fontSize: '4rem' }}></i>
          </div>
          <h1 className="display-4 fw-bold text-dark">Welcome to LearnDude 🎓</h1>
          <p className="lead mt-3 text-muted" style={{ maxWidth: '650px', margin: '0 auto' }}>
            Your Intelligent RAG Study Companion. Upload textbooks and lecture notes to generate instant summaries, structured cheat sheets, and converse with an AI Tutor grounded directly in your study material.
          </p>
          <div className="d-flex justify-content-center gap-3 mt-4">
            <Link to="/signup"><button className="btn btn-dark btn-lg px-4 rounded-pill">Get Started Free</button></Link>
            <Link to="/login"><button className="btn btn-outline-secondary btn-lg px-4 rounded-pill">Login</button></Link>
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
      <div className="p-4 mb-4 bg-primary bg-opacity-10 rounded-4 d-flex justify-content-between align-items-center animate__animated animate__fadeIn border border-primary border-opacity-10">
        <div>
          <span className="badge bg-primary px-3 py-1 mb-2 rounded-pill">AI-Powered Learning Platform</span>
          <h2 className="fw-bold text-dark mb-1">Welcome back, {user?.name || "Scholar"}!</h2>
          <p className="text-muted mb-0">
            You have indexed <strong>{stats.totalModules} modules</strong> ({stats.totalChunks} semantic chunks) ready for AI Tutor questions.
          </p>
        </div>
        <div className="d-none d-md-block text-primary pe-3">
          <i className="bi bi-robot" style={{ fontSize: '4rem', opacity: 0.85 }}></i>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="row g-3 mb-4">
        <StatCard 
          title="Indexed Modules" 
          value={stats.totalModules} 
          subtext={`${stats.totalChunks} RAG Chunks`} 
          subtextClass="text-primary"
          icon="bi-journal-bookmark" 
          iconColor="text-primary" 
          bgIcon="bg-primary bg-opacity-10"
          loading={loading}
        />
        <StatCard 
          title="Average Quiz Score" 
          value={`${stats.avgScore}%`} 
          subtext={stats.avgScore >= 80 ? "Excellent Mastery!" : "Keep practicing"} 
          subtextClass={stats.avgScore >= 80 ? "text-success" : "text-warning"}
          icon="bi-trophy" 
          iconColor="text-success" 
          bgIcon="bg-success bg-opacity-10"
          loading={loading}
        />
        <StatCard 
          title="Est. Study Time" 
          value={`${stats.studyTime}h`} 
          subtext="Based on activity" 
          subtextClass="text-info"
          icon="bi-clock-history" 
          iconColor="text-info" 
          bgIcon="bg-info bg-opacity-10"
          loading={loading}
        />
        <StatCard 
          title="Academic Rank" 
          value={stats.rank} 
          subtext="Level Up!" 
          subtextClass="text-danger"
          icon="bi-award" 
          iconColor="text-danger" 
          bgIcon="bg-danger bg-opacity-10"
          loading={loading}
        />
      </div>

      {/* Main Content Area */}
      <div className="row g-4">
        
        {/* Left Column: Quick Actions */}
        <div className="col-lg-8">
          <h5 className="fw-bold mb-3 d-flex align-items-center gap-2">
            <i className="bi bi-lightning-charge-fill text-warning"></i> Quick Actions
          </h5>
          
          <div className="row g-3">
            <div className="col-md-4">
              <Link to="/upload" className="text-decoration-none">
                <div className="card h-100 border-0 shadow-sm hover-shadow p-3 text-center rounded-4 transition-all">
                  <div className="mb-2 text-primary"><i className="bi bi-cloud-arrow-up fs-1"></i></div>
                  <h6 className="fw-bold text-dark">Upload PDF</h6>
                  <p className="text-muted small mb-0">Index notes &amp; prep AI Tutor</p>
                </div>
              </Link>
            </div>

            <div className="col-md-4">
              <Link to="/modules" className="text-decoration-none">
                <div className="card h-100 border-0 shadow-sm hover-shadow p-3 text-center rounded-4 transition-all">
                  <div className="mb-2 text-info"><i className="bi bi-robot fs-1"></i></div>
                  <h6 className="fw-bold text-dark">Ask LearnDude</h6>
                  <p className="text-muted small mb-0">Ask questions with sources</p>
                </div>
              </Link>
            </div>

            <div className="col-md-4">
              <Link to="/tests" className="text-decoration-none">
                <div className="card h-100 border-0 shadow-sm hover-shadow p-3 text-center rounded-4 transition-all">
                  <div className="mb-2 text-success"><i className="bi bi-clipboard-check fs-1"></i></div>
                  <h6 className="fw-bold text-dark">Practice Quizzes</h6>
                  <p className="text-muted small mb-0">Test your mastery</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Latest Module Banner */}
          {latestDoc && (
            <div className="card border-0 shadow-sm p-4 mt-4 bg-dark text-white rounded-4">
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div>
                  <span className="badge bg-light text-dark mb-1">Continue Learning</span>
                  <h5 className="fw-bold mb-1">{latestDoc.originalName}</h5>
                  <p className="mb-0 text-muted small">
                    {latestDoc.summary ? latestDoc.summary.substring(0, 110) + "..." : "Study notes & AI Tutor ready."}
                  </p>
                </div>
                <button 
                  onClick={() => navigate(`/document/${latestDoc._id}`)}
                  className="btn btn-primary fw-semibold rounded-pill px-4 text-nowrap"
                >
                  Open Module <i className="bi bi-arrow-right ms-1"></i>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Tips & Features */}
        <div className="col-lg-4">
          <h5 className="fw-bold mb-3 d-flex align-items-center gap-2">
            <i className="bi bi-lightbulb-fill text-warning"></i> Study Tips &amp; RAG
          </h5>
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <ul className="list-group list-group-flush">
              <li className="list-group-item border-0 py-3">
                <div className="d-flex">
                  <i className="bi bi-patch-check-fill text-primary me-3 mt-1 fs-5"></i>
                  <div>
                    <h6 className="fw-semibold mb-1">Ask Grounded Questions</h6>
                    <small className="text-muted">Use "Ask LearnDude" for answers backed by page-level citations.</small>
                  </div>
                </div>
              </li>
              <li className="list-group-item border-0 py-3">
                <div className="d-flex">
                  <i className="bi bi-patch-check-fill text-success me-3 mt-1 fs-5"></i>
                  <div>
                    <h6 className="fw-semibold mb-1">Target Weak Concepts</h6>
                    <small className="text-muted">Generate custom quizzes by topic to isolate tricky areas before exams.</small>
                  </div>
                </div>
              </li>
              <li className="list-group-item border-0 py-3">
                <div className="d-flex">
                  <i className="bi bi-patch-check-fill text-info me-3 mt-1 fs-5"></i>
                  <div>
                    <h6 className="fw-semibold mb-1">Review Cheat Sheets</h6>
                    <small className="text-muted">Read bulleted concepts, advantages, and limitations in Study Notes.</small>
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
const StatCard = ({ title, value, subtext, subtextClass, icon, iconColor, bgIcon, loading }) => (
  <div className="col-md-3">
    <div className="card border-0 shadow-sm p-3 h-100 rounded-4">
      <div className="d-flex justify-content-between align-items-start">
        <div>
          <p className="text-muted mb-1 small text-uppercase fw-bold" style={{ fontSize: '0.75rem' }}>{title}</p>
          <h3 className="fw-bold mb-1 text-dark">{loading ? "..." : value}</h3>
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

export default Home;