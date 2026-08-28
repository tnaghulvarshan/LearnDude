import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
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

  // --- 1. Parser: Split by [HEADER] tag and clean side headings ---
  const parseTopics = (htmlContent) => {
    if (!htmlContent) return [];
    
    let clean = htmlContent
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .replace(/<h3>/g, '')
      .replace(/<\/h3>/g, '')
      .replace(/Dis\s+Advantages/gi, 'Disadvantages')
      .replace(/Dis\s*\n\s*Advantages/gi, 'Disadvantages');

    const parts = clean.split('[HEADER]');
    const topics = [];

    parts.forEach((part) => {
      if (!part.trim()) return;

      let splitIndex = part.indexOf('\n');
      if (splitIndex === -1) splitIndex = part.indexOf('</b>');
      if (splitIndex === -1) splitIndex = 50;

      let title = part.substring(0, splitIndex).replace(/:/g, '').trim();
      let body = part.substring(splitIndex).trim();

      // Fix split headers like Dis\nAdvantages
      body = body.replace(/Dis\s*\n\s*Advantages/gi, 'Disadvantages:');
      body = body.replace(/Dis\s+Advantages/gi, 'Disadvantages:');

      // Side headings to style (sorted from longest to shortest to prevent partial matching)
      const sideHeadings = [
        "How It Works / Key Functions:",
        "How It Works / Key Functions",
        "Key Logic/Steps:",
        "Key Logic/Steps",
        "Key Characteristics:",
        "Key Characteristics",
        "Applications / Protocols:",
        "Applications / Protocols",
        "Advantages & Limitations:",
        "Advantages & Limitations",
        "Disadvantages:",
        "Disadvantages",
        "Advantages:",
        "Advantages",
        "Applications:",
        "Applications",
        "Complexity:",
        "Complexity",
        "Concept:",
        "Concept"
      ];

      sideHeadings.forEach(heading => {
        const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(\\*\\*|<b>)?${escaped}(\\*\\*|<\\/b>)?`, 'gi');
        const labelText = heading.replace(':', '').trim();
        body = body.replace(regex, `<div class="mt-3 mb-2"><span class="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2 py-1 fw-semibold">${labelText}</span></div>`);
      });

      // Format bullet lines nicely
      body = body
        .split('\n')
        .map(line => {
          const trimmed = line.trim();
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
            return `<div class="d-flex align-items-start my-1"><span class="text-primary me-2 fw-bold">&bull;</span><span>${trimmed.substring(2)}</span></div>`;
          }
          return line;
        })
        .join('\n');

      if (title.length > 100) {
        body = title + body;
        title = "Introduction";
      }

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

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center mt-5 pt-5">
        <div className="spinner-border text-primary" role="status"></div>
      </div>
    );
  }
  
  if (!document) return <div className="text-center mt-5">Document not found</div>;

  const topics = parseTopics(document.textPreview);
  const docTitle = document.originalName?.replace(/\.[^/.]+$/, '');

  return (
    <div className="container py-4" style={{ minHeight: '100vh' }}>
      
      {/* Custom Styles */}
      <style>{`
        .step-label {
          color: #0d6efd;
          font-weight: 800;
          text-transform: uppercase;
          font-size: 0.85rem;
          letter-spacing: 1px;
          background: #e7f1ff;
          padding: 4px 8px;
          border-radius: 4px;
          display: inline-block;
          margin-bottom: 8px;
          margin-top: 8px;
        }
        .topic-card {
          transition: transform 0.2s;
        }
        .topic-card:hover {
          transform: translateY(-2px);
        }
        .topic-body {
          color: #495057;
        }
        .nav-pills .nav-link.active {
          background-color: #212529 !important;
          color: #ffffff !important;
          font-weight: 600;
        }
        .nav-pills .nav-link {
          color: #495057;
          font-weight: 500;
        }
      `}</style>

      {/* DOCUMENT HEADER */}
      <div className="mb-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <span className="badge bg-danger bg-opacity-10 text-danger px-2 py-1 fw-bold">PDF</span>
              <span className="badge bg-light text-muted border px-2 py-1">
                {document.pageCount || 1} {document.pageCount === 1 ? 'page' : 'pages'}
              </span>
              {document.chunkCount > 0 && (
                <span className="badge bg-primary bg-opacity-10 text-primary px-2 py-1">
                  <i className="bi bi-cpu me-1"></i>{document.chunkCount} RAG Chunks
                </span>
              )}
            </div>
            <h2 className="fw-bold text-dark mb-0">{docTitle}</h2>
          </div>

          <div className="d-flex gap-2">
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
            <div className="card border-0 shadow-sm rounded-4 mb-4 bg-primary text-white">
              <div className="card-body p-4">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <h5 className="fw-bold mb-0"><i className="bi bi-stars me-2"></i>Executive Summary</h5>
                  <button 
                    onClick={() => setActiveTab('chat')} 
                    className="btn btn-sm btn-light rounded-pill px-3 fw-semibold text-primary"
                  >
                    Ask Questions <i className="bi bi-arrow-right ms-1"></i>
                  </button>
                </div>
                <p className="mb-0 opacity-90" style={{ lineHeight: '1.7' }}>
                  {document.summary || "No summary available."}
                </p>
              </div>
            </div>

            {/* Topics Heading */}
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="text-muted fw-bold text-uppercase small tracking-wide mb-0">
                Exam Cheat Sheet Topics ({topics.length})
              </h5>
              <small className="text-muted">Structured for quick exam review</small>
            </div>
            
            {/* Topic Cards */}
            {topics.map((topic, index) => (
              <div key={index} className="card topic-card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
                <div className="card-header bg-white border-0 p-4 pb-0 d-flex align-items-center">
                  <div 
                    className="bg-light rounded-circle d-flex align-items-center justify-content-center me-3" 
                    style={{ width: '45px', height: '45px', minWidth: '45px' }}
                  >
                    <span className="fw-bold text-primary">{index + 1}</span>
                  </div>
                  <h5 className="fw-bold text-dark mb-0">{topic.title}</h5>
                </div>

                <div className="card-body p-4 pt-2">
                  <div 
                    className="topic-body"
                    style={{ lineHeight: '1.8', fontSize: '1.05rem' }}
                    dangerouslySetInnerHTML={{ __html: topic.body }} 
                  />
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
            <div className="card border-0 shadow-sm rounded-4 p-4">
              <h5 className="fw-bold mb-4">Document Details &amp; Vector Index Status</h5>
              
              <ul className="list-group list-group-flush mb-4">
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Document Name</span>
                  <span className="fw-semibold text-dark">{document.originalName}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Total Pages</span>
                  <span className="fw-semibold text-dark">{document.pageCount || 1}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">RAG Vector Chunks</span>
                  <span className="badge bg-primary bg-opacity-10 text-primary fs-6">
                    {document.chunkCount || 0} Chunks
                  </span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Embedding Status</span>
                  <span className="badge bg-success bg-opacity-10 text-success fs-6">
                    {document.processingStatus?.embeddings || 'completed'}
                  </span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center py-3">
                  <span className="text-muted">Uploaded On</span>
                  <span className="fw-semibold text-dark">
                    {new Date(document.createdAt).toLocaleDateString()}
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