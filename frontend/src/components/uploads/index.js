import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const Upload = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploadStage, setUploadStage] = useState('');
  const [aiResult, setAiResult] = useState(null); 

  // Handle File Selection
  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
    } else {
      toast.error("Please select a valid PDF file (.pdf)");
    }
  };

  // Handle Form Submit
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please select a PDF file first!");

    const formData = new FormData();
    formData.append('file', file); 

    setLoading(true);
    setUploadStage('Uploading PDF & Extracting Page Data...');
    const toastId = toast.loading("Processing document with LearnDude RAG Engine...");

    try {
      const token = localStorage.getItem('token');
      if (!token || token === 'null' || token === 'undefined') {
        toast.error("Please log in to upload study materials!", { id: toastId });
        setLoading(false);
        navigate('/login');
        return;
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';

      setTimeout(() => {
        setUploadStage('Generating Exam Cheat Sheet & Summary with Gemini...');
      }, 3000);

      setTimeout(() => {
        setUploadStage('Creating Semantic Chunks & Indexing Vector Embeddings...');
      }, 7000);

      const response = await axios.post(`${apiUrl}/api/docs/upload`, formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success("Document Ingested & AI Tutor Prepared!", { id: toastId });
      setAiResult(response.data);
      setLoading(false);

    } catch (error) {
      console.error(error);
      const errorMsg = error.response?.data?.message || "Upload failed. Please check file format.";
      toast.error(errorMsg, { id: toastId });
      setLoading(false);

      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        setTimeout(() => navigate('/login'), 1500);
      }
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8">
          
          {/* Upload Card */}
          <div className="card border-0 shadow-sm p-4 p-md-5 rounded-4">
            <h2 className="fw-bold text-center mb-2">Upload Study Material</h2>
            <p className="text-muted text-center mb-4">
              LearnDude extracts text, builds structured cheat sheets, and indexes vectors for your AI Tutor.
            </p>
            
            {!aiResult ? (
              // --- VIEW 1: UPLOAD FORM ---
              <form onSubmit={handleUpload}>
                <div className="mb-4 text-center">
                  <label 
                    htmlFor="fileInput" 
                    className="d-block p-5 border border-2 border-dashed rounded-4 bg-light hover-shadow transition-all"
                    style={{ cursor: 'pointer', borderStyle: 'dashed' }}
                  >
                    <i className="bi bi-cloud-arrow-up text-primary" style={{ fontSize: '3.5rem' }}></i>
                    <h5 className="mt-3 fw-bold text-dark">
                      {file ? file.name : "Click or Drag & Drop PDF here"}
                    </h5>
                    <p className="text-muted small mb-0">PDF files up to 25MB supported</p>
                  </label>
                  <input 
                    id="fileInput" 
                    type="file" 
                    accept=".pdf" 
                    onChange={handleFileChange} 
                    className="d-none" 
                  />
                </div>

                {loading && (
                  <div className="mb-4 text-center p-3 bg-light rounded-3 border">
                    <div className="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
                    <span className="fw-semibold text-dark small">{uploadStage}</span>
                  </div>
                )}

                <div className="d-grid">
                  <button 
                    type="submit" 
                    className="btn btn-dark py-3 rounded-pill fw-semibold" 
                    disabled={loading || !file}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Ingesting with RAG Pipeline...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-cpu me-2"></i>
                        Start AI Ingestion
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              // --- VIEW 2: SUCCESS VIEW ---
              <div className="text-center animate__animated animate__fadeIn">
                <div className="mb-3 text-success">
                  <i className="bi bi-check-circle-fill" style={{ fontSize: '3.5rem' }}></i>
                </div>
                <h3 className="fw-bold">Ingestion Complete!</h3>
                <p className="text-muted">
                  Your document has been summarized, chunked, and indexed for semantic search.
                </p>
                
                {/* Stats row */}
                <div className="row g-2 my-3 justify-content-center">
                  <div className="col-4">
                    <div className="p-2 border rounded-3 bg-light">
                      <span className="text-muted small d-block">Pages</span>
                      <strong className="text-dark fs-5">{aiResult.pageCount || 1}</strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="p-2 border rounded-3 bg-light">
                      <span className="text-muted small d-block">RAG Chunks</span>
                      <strong className="text-primary fs-5">{aiResult.chunkCount || 0}</strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="p-2 border rounded-3 bg-light">
                      <span className="text-muted small d-block">AI Tutor</span>
                      <strong className="text-success fs-5">Ready</strong>
                    </div>
                  </div>
                </div>

                <div className="alert alert-light text-start border rounded-3 mt-4">
                  <strong className="d-flex align-items-center gap-1 text-dark">
                    <i className="bi bi-stars text-warning"></i> AI Summary Preview:
                  </strong>
                  <p className="mt-2 mb-0 text-muted small" style={{ lineHeight: '1.6' }}>
                    {aiResult.summary 
                      ? (aiResult.summary.length > 220 ? aiResult.summary.substring(0, 220) + "..." : aiResult.summary)
                      : "Document processed and ready for study."}
                  </p>
                </div>

                <div className="d-flex justify-content-center gap-3 mt-4 flex-wrap">
                  <button onClick={() => navigate('/modules')} className="btn btn-outline-secondary rounded-pill px-4">
                    All Modules
                  </button>
                  <button 
                    className="btn btn-primary rounded-pill px-4"
                    onClick={() => navigate(`/document/${aiResult._id}`)}
                  >
                    Open Document &amp; AI Tutor <i className="bi bi-arrow-right ms-2"></i>
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
};

export default Upload;