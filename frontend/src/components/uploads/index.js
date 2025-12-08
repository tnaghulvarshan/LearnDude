import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const Upload = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null); 

  // Handle File Selection
  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
    } else {
      toast.error("Please select a valid PDF file");
    }
  };

  // Handle Form Submit
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please select a file first!");

    const formData = new FormData();
    formData.append('file', file); 

    setLoading(true);
    const toastId = toast.loading("Uploading & Analyzing... This takes a few seconds.");

    try {
      const token = localStorage.getItem('token');
      // Ensure this matches your actual backend port (usually 5000)
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';

      const response = await axios.post(`${apiUrl}/api/docs/upload`, formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      // Success
      toast.success("AI Analysis Complete!", { id: toastId });
      setAiResult(response.data); // This object contains the _id we need
      setLoading(false);

    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Upload failed", { id: toastId });
      setLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8">
          
          {/* Upload Card */}
          <div className="card border-0 shadow-sm p-4">
            <h2 className="fw-bold text-center mb-4">Upload Study Material</h2>
            
            {!aiResult ? (
              // --- VIEW 1: UPLOAD FORM ---
              <form onSubmit={handleUpload}>
                <div className="mb-4 text-center">
                    <label 
                        htmlFor="fileInput" 
                        className="d-block p-5 border border-2 border-dashed rounded bg-light"
                        style={{ cursor: 'pointer', borderStyle: 'dashed' }}
                    >
                        <i className="bi bi-cloud-arrow-up text-primary" style={{ fontSize: '3rem' }}></i>
                        <h5 className="mt-3 fw-semibold">
                            {file ? file.name : "Click to Upload PDF"}
                        </h5>
                        <p className="text-muted small mb-0">Max file size: 10MB</p>
                    </label>
                    <input 
                        id="fileInput" 
                        type="file" 
                        accept=".pdf" 
                        onChange={handleFileChange} 
                        className="d-none" 
                    />
                </div>

                <div className="d-grid">
                    <button 
                        type="submit" 
                        className="btn btn-dark py-2 fw-semibold" 
                        disabled={loading || !file}
                    >
                        {loading ? (
                            <>
                                <span className="spinner-border spinner-border-sm me-2"></span>
                                Analyzing with Gemini AI...
                            </>
                        ) : (
                            "Start Analysis"
                        )}
                    </button>
                </div>
              </form>
            ) : (
              // --- VIEW 2: SUCCESS VIEW ---
              <div className="text-center animate__animated animate__fadeIn">
                <div className="mb-3 text-success">
                    <i className="bi bi-check-circle-fill" style={{ fontSize: '3rem' }}></i>
                </div>
                <h3 className="fw-bold">Analysis Complete!</h3>
                <p className="text-muted">Your document has been processed.</p>
                
                <div className="alert alert-light text-start border mt-4">
                    <strong>AI Summary Preview:</strong>
                    <p className="mt-2 mb-0 text-muted">
                        {/* Show the first 150 characters of the summary */}
                        {aiResult.summary 
                            ? aiResult.summary.substring(0, 150) + "..." 
                            : "Summary generated successfully."}
                    </p>
                </div>

                <div className="d-flex justify-content-center gap-3 mt-4">
                    <button onClick={() => navigate('/')} className="btn btn-outline-secondary">
                        Go Home
                    </button>
                    
                    {/* THIS BUTTON NOW NAVIGATES TO THE DOCUMENT VIEW */}
                    <button 
                        className="btn btn-primary"
                        onClick={() => navigate(`/document/${aiResult._id}`)}
                    >
                        View Full Summary <i className="bi bi-arrow-right ms-2"></i>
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