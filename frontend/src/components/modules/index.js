import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const Modules = () => {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(''); // Search State
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDocs = async () => {
      try {
        const token = localStorage.getItem('token');
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
        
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

    fetchDocs();
  }, []);

  // Filter Logic
  const filteredDocs = docs.filter(doc => 
    doc.originalName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="text-center mt-5"><div className="spinner-border text-primary"></div></div>;

  return (
    <div className="container py-4">
      {/* Header with Search */}
      <div className="row align-items-center mb-4 g-3">
        <div className="col-md-6">
            <h2 className="fw-bold mb-0">My Modules</h2>
            <p className="text-muted mb-0">Select a topic to start learning.</p>
        </div>
        <div className="col-md-6 d-flex gap-2 justify-content-md-end">
            <div className="input-group" style={{ maxWidth: '300px' }}>
                <span className="input-group-text bg-white border-end-0"><i className="bi bi-search text-muted"></i></span>
                <input 
                    type="text" 
                    className="form-control border-start-0 ps-0" 
                    placeholder="Search modules..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
            <button onClick={() => navigate('/upload')} className="btn btn-dark text-nowrap">
                <i className="bi bi-plus-lg me-2"></i> Upload
            </button>
        </div>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="text-center py-5 bg-light rounded-3">
            <i className="bi bi-search text-muted" style={{ fontSize: '2rem' }}></i>
            <h5 className="mt-3 text-muted">No modules found matching "{searchTerm}"</h5>
        </div>
      ) : (
        <div className="row g-4">
          {filteredDocs.map((doc) => (
            <div key={doc._id} className="col-md-4 col-lg-3">
              <div className="card h-100 border-0 shadow-sm hover-shadow transition-all">
                
                <div className="card-body p-4" style={{cursor: 'pointer'}} onClick={() => navigate(`/document/${doc._id}`)}>
                  <div className="mb-3">
                    <div className="rounded bg-danger bg-opacity-10 text-danger d-inline-flex align-items-center justify-content-center" style={{ width: '50px', height: '50px' }}>
                        <i className="bi bi-file-earmark-pdf fs-4"></i>
                    </div>
                  </div>
                  <h6 className="fw-bold text-truncate" title={doc.originalName}>
                    {doc.originalName.replace('.pdf', '')}
                  </h6>
                  <p className="text-muted small">Click to read notes...</p>
                </div>

                <div className="card-footer bg-white border-0 pb-4 px-4 d-flex justify-content-between">
                    <button onClick={() => navigate(`/document/${doc._id}`)} className="btn btn-sm btn-outline-secondary">
                        Notes
                    </button>
                    <button onClick={() => navigate(`/document/${doc._id}/quiz`)} className="btn btn-sm btn-primary">
                        <i className="bi bi-lightning-fill me-1"></i> Quiz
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