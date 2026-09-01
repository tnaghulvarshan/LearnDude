import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import DocumentChat from './DocumentChat';

const DocumentView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('notes'); // 'notes' | 'chat' | 'quiz' | 'overview'
  
  // Custom Quiz state
  const [quizTopic, setQuizTopic] = useState('');
  const [quizDifficulty, setQuizDifficulty] = useState('medium');
  const [quizCount, setQuizCount] = useState(10);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`${apiUrl}/api/docs/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDocument(res.data);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching doc:", err);
        toast.error("Failed to load document");
        setLoading(false);
      }
    };
    fetchDocument();
  }, [id, apiUrl]);

  // --- 1. Parser: Cleanly split notes into structured topic cards ---
  const parseTopics = (text) => {
    if (!text) return [];
    
    let clean = text
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .replace(/<h3>/g, '')
      .replace(/<\/h3>/g, '')
      .trim();

    let parts = clean.split(/\[HEADER\]/i);
    if (parts.length <= 1) {
      parts = clean.split(/(?=^#{1,3}\s+|^\d+\.\s+[A-Z])/m);
    }

    const topics = [];

    parts.forEach((part, idx) => {
      const trimmed = part.trim();
      if (!trimmed) return;

      const lines = trimmed.split('\n');
      let title = lines[0]
        .replace(/^#{1,4}\s*/, '')
        .replace(/\[HEADER\]/gi, '')
        .replace(/:/g, '')
        .trim();
      
      let body = lines.slice(1).join('\n').trim();

      if (!body && lines.length === 1) {
        body = title;
        title = `Topic ${idx + 1}`;
      }

      if (title.length > 90) {
        body = title + '\n\n' + body;
        title = `Key Concept ${idx + 1}`;
      }

      // Convert clean side-headings only at the start of lines into markdown h4
      body = body
        .replace(/^-\s*\*\*(Concept|What is it\??|How It Works|Key Functions|How It Works \/ Key Functions|Key Logic\/Steps|Key Characteristics|Applications|Applications \/ Protocols|Advantages & Limitations|Advantages|Disadvantages|Limitations|Complexity)\*\*:\s*/gim, '#### $1\n')
        .replace(/^\*\*(Concept|What is it\??|How It Works|Key Functions|How It Works \/ Key Functions|Key Logic\/Steps|Key Characteristics|Applications|Applications \/ Protocols|Advantages & Limitations|Advantages|Disadvantages|Limitations|Complexity)\*\*:\s*/gim, '#### $1\n')
        .replace(/^(Concept|What is it\??|How It Works|Key Functions|How It Works \/ Key Functions|Key Logic\/Steps|Key Characteristics|Applications|Applications \/ Protocols|Advantages & Limitations|Advantages|Disadvantages|Limitations|Complexity):\s*/gim, '#### $1\n');

      topics.push({ title, body });
    });

    return topics;
  };

  // --- 2. Handle Re-indexing ---
  const handleReindex = async () => {
    setReindexing(true);
    const toastId = toast.loading('Re-indexing document chunks and embeddings...');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(`${apiUrl}/api/docs/${id}/reindex`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(res.data.message || 'Re-indexed successfully!', { id: toastId });
      setDocument(prev => ({
        ...prev,
        chunkCount: res.data.chunkCount,
        processingStatus: { ...prev?.processingStatus, embeddings: 'completed' }
      }));
    } catch (err) {
      toast.error('Re-indexing failed. Check server logs.', { id: toastId });
    } finally {
      setReindexing(false);
    }
  };

  // --- 3. Handle Custom Topic Quiz Generation ---
  const handleGenerateCustomQuiz = async (e) => {
    e.preventDefault();
    setGeneratingQuiz(true);
    const toastId = toast.loading('Generating topic-targeted quiz with AI...');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(`${apiUrl}/api/docs/${id}/quiz/targeted`, {
        topic: quizTopic,
        difficulty: quizDifficulty,
        questionCount: quizCount
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data.success && res.data.quiz?.length > 0) {
        toast.success('Custom Quiz Ready!', { id: toastId });
        navigate(`/document/${id}/quiz`);
      } else {
        toast.error('Could not generate quiz. Try standard quiz instead.', { id: toastId });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Quiz generation failed', { id: toastId });
    } finally {
      setGeneratingQuiz(false);
    }
  };

  // --- Handle Document Delete ---
  const handleDeleteDocument = async () => {
    if (!window.confirm(`Are you sure you want to delete "${docTitle}"? This will remove all notes, Pinecone vector embeddings, and conversation history.`)) {
      return;
    }
    const toastId = toast.loading('Deleting document and vector embeddings...');
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${apiUrl}/api/docs/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Document and vector embeddings deleted!', { id: toastId });
      navigate('/modules');
    } catch (err) {
      toast.error('Failed to delete document', { id: toastId });
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center mt-5 pt-5">
        <div className="spinner-border text-primary" role="status"></div>
      </div>
    );
  }
  
  if (!document) return <div className="text-center mt-5">Document not found</div>;

  const topics = parseTopics(document.textPreview);
  const docTitle = document.title || document.originalName?.replace(/\.[^/.]+$/, '');

  return (
    <div className="container py-4" style={{ minHeight: '100vh' }}>
      
      {/* Custom Styles */}
      <style>{`
        .topic-card {
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .topic-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0,0,0,0.06) !important;
        }
        .nav-pills .nav-link {
          color: #64748b;
          font-weight: 600;
          font-size: 0.94rem;
          padding: 10px 16px;
          border-radius: 12px;
          transition: all 0.2s ease;
        }
        .nav-pills .nav-link:hover {
          color: #0f172a;
          background-color: #f1f5f9;
        }
        .nav-pills .nav-link.active {
          background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
          color: #ffffff !important;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
        }
      `}</style>

      {/* DOCUMENT HEADER */}
      <div className="mb-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
              <span className="badge bg-danger bg-opacity-10 text-danger px-2 py-1 fw-bold">PDF</span>
              {document.fileSizeFormatted && (
                <span className="badge bg-light text-muted border px-2 py-1">
                  {document.fileSizeFormatted}
                </span>
              )}
              <span className="badge bg-light text-muted border px-2 py-1">
                {document.pageCount || 1} {document.pageCount === 1 ? 'page' : 'pages'}
              </span>
              {(document.totalChunks > 0 || document.chunkCount > 0) && (
                <span className="badge bg-primary bg-opacity-10 text-primary px-2 py-1">
                  <i className="bi bi-cpu me-1"></i>{document.totalChunks || document.chunkCount} RAG Chunks
                </span>
              )}
            </div>
            <h2 className="fw-bold text-dark mb-0">{docTitle}</h2>
          </div>

          <div className="d-flex gap-2 align-items-center flex-wrap">
            <button 
              onClick={() => navigate('/modules')} 
              className="btn btn-outline-secondary btn-sm rounded-pill px-3"
            >
              <i className="bi bi-arrow-left me-1"></i> All Modules
            </button>
            <button 
              onClick={() => navigate('/upload')} 
              className="btn btn-dark btn-sm rounded-pill px-3"
            >
              <i className="bi bi-plus-lg me-1"></i> New PDF
            </button>
            <button 
              onClick={handleDeleteDocument} 
              className="btn btn-outline-danger btn-sm rounded-pill px-3"
              title="Delete this document and all Pinecone vectors"
            >
              <i className="bi bi-trash3 me-1"></i> Delete
            </button>
          </div>
        </div>

        {/* KEYWORDS */}
        <div className="d-flex gap-1 flex-wrap mt-3">
          {document.keywords && document.keywords.map((word, i) => (
            <span key={i} className="badge bg-white text-secondary border rounded-pill fw-normal px-3 py-1">
              #{word}
            </span>
          ))}
        </div>
      </div>

      {/* TAB NAVIGATION */}
      <ul className="nav nav-pills nav-fill bg-white p-2 rounded-4 shadow-sm mb-4 border">
        <li className="nav-item">
          <button 
            className={`nav-link rounded-3 ${activeTab === 'notes' ? 'active' : ''}`}
            onClick={() => setActiveTab('notes')}
          >
            <i className="bi bi-book-half me-2"></i>Study Notes
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link rounded-3 ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <i className="bi bi-robot me-2"></i>Ask LearnDude (AI Tutor)
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link rounded-3 ${activeTab === 'quiz' ? 'active' : ''}`}
            onClick={() => setActiveTab('quiz')}
          >
            <i className="bi bi-clipboard-check me-2"></i>Practice Quiz
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link rounded-3 ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <i className="bi bi-info-circle me-2"></i>Overview &amp; Index
          </button>
        </li>
      </ul>

      {/* TAB CONTENTS */}
      
      {/* 1. STUDY NOTES TAB */}
      {activeTab === 'notes' && (
        <div className="row g-4 justify-content-center">
          <div className="col-lg-10">
            
            {/* Quick Summary Banner */}
            <div 
              className="card border-0 shadow-sm rounded-4 mb-4 text-white overflow-hidden text-start"
              style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)' }}
            >
              <div className="card-body p-4 text-start">
                <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-white text-dark rounded-pill px-3 py-1.5 fw-semibold">
                      <i className="bi bi-stars  text-warning me-1.5"></i> Executive Summary
                    </span>
                  </div>
                  <button 
                    onClick={() => setActiveTab('chat')} 
                    className="btn btn-sm btn-white bg-white rounded-pill px-3.5 py-1.5 fw-semibold text-primary shadow-sm"
                  >
                    Ask AI Tutor <i className="bi bi-arrow-right ms-1"></i>
                  </button>
                </div>
                <p className="mb-0 text-white opacity-95 text-start" style={{ lineHeight: '1.75', fontSize: '1.02rem' }}>
                  {document.summary || "No summary available."}
                </p>
              </div>
            </div>

            {/* Topics Heading */}
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="text-secondary fw-bold text-uppercase small tracking-wide mb-0">
                <i className="bi bi-journal-text text-primary me-2"></i>Exam Cheat Sheet Topics ({topics.length})
              </h6>
              <span className="badge bg-light text-muted border rounded-pill px-3 py-1 fw-normal">
                Structured for quick exam review
              </span>
            </div>
            
            {/* Topic Cards */}
            {topics.map((topic, index) => (
              <div key={index} className="card topic-card border border-light-subtle shadow-sm rounded-4 mb-4 overflow-hidden text-start">
                <div className="card-header bg-white border-0 p-4 pb-2 d-flex align-items-center">
                  <div 
                    className="bg-primary bg-opacity-10 text-primary rounded-3 d-flex align-items-center justify-content-center me-3 fw-bold fs-6" 
                    style={{ width: '38px', height: '38px', minWidth: '38px' }}
                  >
                    {index + 1}
                  </div>
                  <h5 className="fw-bold text-dark mb-0">{topic.title}</h5>
                </div>

                <div className="card-body p-4 pt-2 text-start">
                  <div className="topic-body text-start" style={{ fontSize: '0.98rem' }}>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h4: ({ children }) => (
                          <div className="mt-3 mb-2 text-start">
                            <span 
                              className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2.5 py-1.5 fw-semibold rounded-pill"
                              style={{ fontSize: '0.82rem', letterSpacing: '0.2px' }}
                            >
                              {children}
                            </span>
                          </div>
                        ),
                        p: ({ children }) => (
                          <p className="mb-2 text-dark text-start" style={{ lineHeight: '1.75', color: '#334155' }}>
                            {children}
                          </p>
                        ),
                        ul: ({ children }) => (
                          <ul className="ps-3 mb-2 text-start" style={{ lineHeight: '1.75', color: '#334155' }}>
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="ps-3 mb-2 text-start" style={{ lineHeight: '1.75', color: '#334155' }}>
                            {children}
                          </ol>
                        ),
                        li: ({ children }) => (
                          <li className="mb-1.5 text-start">{children}</li>
                        ),
                        strong: ({ children }) => (
                          <strong className="text-dark fw-bold">{children}</strong>
                        )
                      }}
                    >
                      {topic.body}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. ASK LEARNDUDE (RAG CHAT) TAB */}
      {activeTab === 'chat' && (
        <div className="row justify-content-center">
          <div className="col-lg-10">
            <DocumentChat documentId={document._id} documentTitle={docTitle} />
          </div>
        </div>
      )}

      {/* 3. PRACTICE QUIZ TAB */}
      {activeTab === 'quiz' && (
        <div className="row justify-content-center g-4">
          
          {/* Default Quick Quiz Card */}
          <div className="col-md-5">
            <div className="card h-100 border-0 shadow-sm rounded-4 p-4 text-center">
              <div className="mb-3 text-primary">
                <i className="bi bi-lightning-charge-fill" style={{ fontSize: '3rem' }}></i>
              </div>
              <h4 className="fw-bold">Standard Quiz</h4>
              <p className="text-muted small">
                Test your comprehensive knowledge across all topics in this document.
              </p>
              
              {document.quizScore !== null && document.quizScore !== undefined && (
                <div className="my-3">
                  <span className="badge bg-success bg-opacity-10 text-success fs-6 px-3 py-2">
                    Latest Score: {document.quizScore}%
                  </span>
                </div>
              )}

              <div className="mt-auto pt-3">
                <button 
                  onClick={() => navigate(`/document/${document._id}/quiz`)}
                  className="btn btn-primary btn-lg w-100 rounded-pill fw-semibold"
                >
                  {document.quizScore !== null ? 'Retake Standard Quiz' : 'Start Standard Quiz'}
                </button>
              </div>
            </div>
          </div>

          {/* Targeted / Topic-Focused RAG Quiz Card */}
          <div className="col-md-5">
            <div className="card h-100 border-0 shadow-sm rounded-4 p-4">
              <div className="text-center mb-3 text-success">
                <i className="bi bi-sliders" style={{ fontSize: '3rem' }}></i>
              </div>
              <h4 className="fw-bold text-center">Custom RAG Quiz</h4>
              <p className="text-muted small text-center mb-3">
                Target specific weak concepts, select difficulty, and test with fresh AI-generated questions.
              </p>

              <form onSubmit={handleGenerateCustomQuiz}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold text-muted">Topic / Keyword (Optional)</label>
                  <input 
                    type="text" 
                    className="form-control rounded-3" 
                    placeholder="e.g. Paging, Virtual Memory, Deadlocks"
                    value={quizTopic}
                    onChange={(e) => setQuizTopic(e.target.value)}
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-semibold text-muted">Difficulty</label>
                    <select 
                      className="form-select rounded-3"
                      value={quizDifficulty}
                      onChange={(e) => setQuizDifficulty(e.target.value)}
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label small fw-semibold text-muted">Questions</label>
                    <select 
                      className="form-select rounded-3"
                      value={quizCount}
                      onChange={(e) => setQuizCount(Number(e.target.value))}
                    >
                      <option value={5}>5 Questions</option>
                      <option value={10}>10 Questions</option>
                      <option value={15}>15 Questions</option>
                    </select>
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={generatingQuiz}
                  className="btn btn-dark btn-lg w-100 rounded-pill fw-semibold mt-2"
                >
                  {generatingQuiz ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Generating Quiz...
                    </>
                  ) : (
                    'Generate Targeted Quiz'
                  )}
                </button>
              </form>

            </div>
          </div>

        </div>
      )}

      {/* 4. OVERVIEW & INDEX TAB */}
      {activeTab === 'overview' && (
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
              <h5 className="fw-bold mb-4 d-flex align-items-center gap-2">
                <i className="bi bi-info-circle text-primary"></i> Document Metadata &amp; Vector Index Details
              </h5>
              
              <ul className="list-group list-group-flush mb-4">
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Document Title</span>
                  <span className="fw-semibold text-dark">{docTitle}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">File Name</span>
                  <span className="fw-semibold text-dark text-truncate" style={{ maxWidth: '280px' }}>{document.originalName}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">File Size</span>
                  <span className="fw-semibold text-dark">{document.fileSizeFormatted || (document.fileSize ? `${Math.round(document.fileSize / 1024)} KB` : 'N/A')}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Total Pages</span>
                  <span className="fw-semibold text-dark">{document.pageCount || 1} pages</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Pinecone Vector Chunks</span>
                  <span className="badge bg-primary bg-opacity-10 text-primary fs-6 px-3 py-2">
                    <i className="bi bi-cpu me-1"></i>{document.totalChunks || document.chunkCount || 0} Chunks
                  </span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Vector Store</span>
                  <span className="fw-semibold text-dark">Pinecone (`rag-index`, 1024-D BGE)</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Upload Date</span>
                  <span className="fw-semibold text-muted small">{document.createdAt ? new Date(document.createdAt).toLocaleString() : 'N/A'}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Last Updated</span>
                  <span className="fw-semibold text-muted small">{document.updatedAt ? new Date(document.updatedAt).toLocaleString() : 'N/A'}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Index Status</span>
                  <span className="badge bg-success bg-opacity-10 text-success fs-6 px-3 py-2">
                    <i className="bi bi-check-circle-fill me-1"></i>{document.processingStatus?.embeddings || 'completed'}
                  </span>
                </li>
              </ul>

              <div className="p-3 bg-light rounded-3 d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="fw-bold mb-1">Re-index Vector Embeddings</h6>
                  <p className="text-muted small mb-0">Re-chunk and regenerate vector embeddings for this document.</p>
                </div>
                <button 
                  onClick={handleReindex} 
                  disabled={reindexing}
                  className="btn btn-outline-dark rounded-pill px-4"
                >
                  {reindexing ? 'Re-indexing...' : 'Re-index'}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DocumentView;