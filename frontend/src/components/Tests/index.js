import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';

const Tests = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        const token = localStorage.getItem('token');
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
        const res = await axios.get(`${apiUrl}/api/docs`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDocuments(res.data);
        setLoading(false);
      } catch (err) {
        toast.error("Failed to load tests.");
        setLoading(false);
      }
    };
    fetchDocuments();
  }, []);

  if (loading) return <div className="text-center mt-5"><div className="spinner-border text-primary"></div></div>;

  return (
    <div className="container py-5">
      <h2 className="fw-bold mb-4">My Quiz Dashboard</h2>
      
      <div className="row g-4">
        {documents.map((doc) => {
          const hasQuiz = doc.quiz && doc.quiz.length > 0;
          // Check if score exists (it might be 0, so check specifically for null)
          const hasScore = doc.quizScore !== null && doc.quizScore !== undefined;
          
          return (
            <div key={doc._id} className="col-md-6 col-lg-4">
              <div className="card h-100 border-0 shadow-sm">
                <div className="card-body p-4">
                  
                  {/* Status Badge */}
                  <div className="mb-3 d-flex justify-content-between align-items-center">
                      <span className="badge bg-light text-dark border">PDF</span>
                      
                      {/* LOGIC TO DISPLAY SCORE OR STATUS */}
                      {hasScore ? (
                          <span className={`badge ${doc.quizScore >= 70 ? 'bg-success' : 'bg-warning'} text-white`}>
                              Score: {doc.quizScore}%
                          </span>
                      ) : hasQuiz ? (
                          <span className="badge bg-primary bg-opacity-10 text-primary">Ready</span>
                      ) : (
                          <span className="badge bg-secondary bg-opacity-10 text-secondary">New</span>
                      )}
                  </div>

                  <h5 className="fw-bold text-truncate">{doc.originalName.replace('.pdf', '')}</h5>
                  <p className="text-muted small mb-4">
                        {doc.summary ? doc.summary.substring(0, 60) + "..." : "No summary available."}
                  </p>
                  
                  <div className="mt-4 d-grid gap-2">
                      <button 
                          onClick={() => navigate(`/document/${doc._id}/quiz`)}
                          className={`btn ${hasScore ? 'btn-outline-primary' : 'btn-primary'} fw-semibold`}
                      >
                          {/* BUTTON TEXT LOGIC */}
                          {hasScore ? 'Retake Quiz' : (hasQuiz ? 'Start Quiz' : 'Generate Quiz')}
                      </button>
                  </div>

                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Tests;