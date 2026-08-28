import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const Modules = () => {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';

  const fetchDocs = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${apiUrl}/api/docs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDocs(res.data);
      setLoading(false);
    } catch (err) {
      toast.error("Failed to load modules");
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  const handleDelete = async (docId, docName, e) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete "${docName}" along with its RAG chunks and chat history?`)) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${apiUrl}/api/docs/${docId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Document deleted successfully');
      setDocs(docs.filter(d => d._id !== docId));
    } catch (err) {
      toast.error('Failed to delete document');
    }
  };

  // Filter Logic
  const filteredDocs = docs.filter(doc => 
    doc.originalName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return (
    <div className="text-center mt-5 pt-5">
      <div className="spinner-border text-primary" role="status"></div>
    </div>
  );

  return (
    <div className="container py-4">
      {/* Header with Search */}
      <div className="row align-items-center mb-4 g-3">
        <div className="col-md-6">
          <h2 className="fw-bold mb-0 text-dark">My Study Modules</h2>
          <p className="text-muted mb-0">Select any module to read cheat sheets, practice quizzes, or chat with your AI Tutor.</p>
        </div>
        <div className="col-md-6 d-flex gap-2 justify-content-md-end">
          <div className="input-group" style={{ maxWidth: '300px' }}>
            <span className="input-group-text bg-white border-end-0"><i className="bi bi-search text-muted"></i></span>
            <input 
              type="text" 
              className="form-control border-start-0 ps-0 rounded-end-pill" 
              placeholder="Search modules..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button onClick={() => navigate('/upload')} className="btn btn-dark text-nowrap rounded-pill px-3">
            <i className="bi bi-plus-lg me-1"></i> Upload PDF
          </button>
        </div>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="text-center py-5 bg-light rounded-4 border">
          <i className="bi bi-journal-x text-muted" style={{ fontSize: '2.5rem' }}></i>
          <h5 className="mt-3 text-muted">No study modules found matching "{searchTerm}"</h5>
          <button onClick={() => navigate('/upload')} className="btn btn-primary rounded-pill px-4 mt-2">
            Upload Your First PDF
          </button>
        </div>
      ) : (
        <div className="row g-4">
          {filteredDocs.map((doc) => (
            <div key={doc._id} className="col-md-6 col-lg-4">
              <div className="card h-100 border-0 shadow-sm rounded-4 hover-shadow transition-all overflow-hidden">
                
                <div 
                  className="card-body p-4" 
                  style={{ cursor: 'pointer' }} 
                  onClick={() => navigate(`/document/${doc._id}`)}
                >
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div className="rounded-3 bg-danger bg-opacity-10 text-danger d-inline-flex align-items-center justify-content-center" style={{ width: '48px', height: '48px' }}>
                      <i className="bi bi-file-earmark-pdf fs-4"></i>
                    </div>

                    <div className="d-flex gap-1 align-items-center">
                      {doc.chunkCount > 0 ? (
                        <span className="badge bg-primary bg-opacity-10 text-primary small">
                          <i className="bi bi-cpu me-1"></i>{doc.chunkCount} chunks
                        </span>
                      ) : (
                        <span className="badge bg-secondary bg-opacity-10 text-secondary small">Notes Ready</span>
                      )}
                      
                      <button 
                        className="btn btn-link text-muted p-1"
                        title="Delete Document"
                        onClick={(e) => handleDelete(doc._id, doc.originalName, e)}
                      >
                        <i className="bi bi-trash3 text-danger opacity-75"></i>
                      </button>
                    </div>
                  </div>

                  <h6 className="fw-bold text-dark text-truncate mb-2" title={doc.originalName}>
                    {doc.originalName.replace(/\.[^/.]+$/, '')}
                  </h6>
                  
                  <p className="text-muted small mb-0" style={{ lineHeight: '1.5' }}>
                    {doc.summary ? (doc.summary.length > 90 ? doc.summary.substring(0, 90) + '...' : doc.summary) : 'Click to explore notes & ask AI tutor.'}
                  </p>
                </div>

                <div className="card-footer bg-light bg-opacity-50 border-0 p-3 d-flex justify-content-between gap-2">
                  <button 
                    onClick={() => navigate(`/document/${doc._id}`)} 
                    className="btn btn-sm btn-outline-secondary rounded-pill px-3 flex-grow-1"
                  >
                    <i className="bi bi-book me-1"></i> Notes
                  </button>
                  <button 
                    onClick={() => navigate(`/document/${doc._id}`)} 
                    className="btn btn-sm btn-outline-primary rounded-pill px-3 flex-grow-1"
                  >
                    <i className="bi bi-robot me-1"></i> Ask AI
                  </button>
                  <button 
                    onClick={() => navigate(`/document/${doc._id}/quiz`)} 
                    className="btn btn-sm btn-dark rounded-pill px-3"
                    title="Take Quiz"
                  >
                    <i className="bi bi-lightning-fill"></i>
                  </button>
                </div>

              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Modules;