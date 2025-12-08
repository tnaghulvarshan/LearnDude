import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams } from 'react-router-dom';

const DocumentView = () => {
  const { id } = useParams();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const token = localStorage.getItem('token');
        const apiUrl = 'http://localhost:5000'; 
        const res = await axios.get(`${apiUrl}/api/docs/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDocument(res.data);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching doc:", err);
        setLoading(false);
      }
    };
    fetchDocument();
  }, [id]);

  if (loading) return (
      <div className="d-flex justify-content-center mt-5">
          <div className="spinner-border text-primary" role="status"></div>
      </div>
  );
  
  if (!document) return <div className="text-center mt-5">Document not found</div>;

  // --- 1. ROBUST PARSER: Split by [HEADER] tag ---
  const parseTopics = (htmlContent) => {
      if (!htmlContent) return [];
      
      // Clean up artifacts
      let clean = htmlContent
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .replace(/<h3>/g, '') // Remove HTML headers if they exist, we use [HEADER]
        .replace(/<\/h3>/g, '');

      // SPLIT by [HEADER]
      // This creates an array where index 0 is usually intro text, and the rest are topics
      const parts = clean.split('[HEADER]');

      const topics = [];

      parts.forEach((part) => {
          if (!part.trim()) return; // Skip empty parts

          // Logic: The first line after [HEADER] is the Title. The rest is the Body.
          // We split the part by the first line break or simply take the first sentence.
          
          // Find the first occurrence of a newline OR a colon OR a bold tag ending
          let splitIndex = part.indexOf('\n');
          if (splitIndex === -1) splitIndex = part.indexOf('</b>'); // Fallback if tight formatting
          if (splitIndex === -1) splitIndex = 50; // Fallback hard limit if no structure

          let title = part.substring(0, splitIndex).replace(/:/g, '').trim();
          let body = part.substring(splitIndex).trim();

          // Highlight Keywords (Concept, Advantages, etc.)
          const sideHeadings = ["Concept:", "Concept", "Key Logic/Steps:", "Key Logic", "Advantages:", "Disadvantages:", "Complexity:"];
          sideHeadings.forEach(heading => {
              // Create a regex that finds these words (even if bolded already)
              const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const regex = new RegExp(`(\\*\\*|<b>)?${escaped}(\\*\\*|<\\/b>)?`, 'gi');
              
              // Wrap in our custom span
              body = body.replace(regex, `<br/><br/><span class="step-label">${heading.replace(':','')}</span>`);
          });

          // Clean up bullet points to be separate lines
          body = body.replace(/\*/g, '').replace(/•/g, ''); // Remove existing bullets
          
          // If the title is too long (likely intro text), treat it as "Introduction"
          if (title.length > 100) {
              body = title + body;
              title = "Introduction";
          }

          topics.push({ title, body });
      });

      return topics;
  };

  const topics = parseTopics(document.textPreview);

  return (
    <div className="container py-5 bg-light" style={{ minHeight: '100vh' }}>
      
      {/* --- CUSTOM CSS --- */}
      <style>{`
        .step-label {
            color: #0d6efd; /* Blue */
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
      `}</style>

      {/* HEADER */}
      <div className="text-center mb-5">
        <h1 className="fw-bold display-6 mb-3">{document.originalName?.replace('.pdf', '')}</h1>
        <div className="d-flex justify-content-center gap-2 flex-wrap">
             {document.keywords && document.keywords.map((word, i) => (
                <span key={i} className="badge bg-secondary opacity-75 rounded-pill fw-normal px-3">
                    #{word}
                </span>
            ))}
        </div>
      </div>

      <div className="row g-4 justify-content-center">
        
        {/* SUMMARY CARD */}
        <div className="col-lg-8">
            <div className="card border-0 shadow-sm rounded-4 mb-4 bg-primary text-white">
                <div className="card-body p-4">
                    <h5 className="fw-bold mb-3"><i className="bi bi-stars me-2"></i>Quick Summary</h5>
                    <p className="mb-0 opacity-90" style={{ lineHeight: '1.7' }}>
                        {document.summary || "No summary available."}
                    </p>
                </div>
            </div>
        </div>

        {/* STEP-BY-STEP TOPICS */}
        <div className="col-lg-8">
            <h5 className="text-muted fw-bold mb-4 text-uppercase small tracking-wide">
                Study Topics ({topics.length})
            </h5>
            
            {topics.map((topic, index) => (
                <div key={index} className="card topic-card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
                    <div className="card-header bg-white border-0 p-4 pb-0 d-flex align-items-center">
                         <div className="bg-light rounded-circle d-flex align-items-center justify-content-center me-3" 
                              style={{ width: '45px', height: '45px', minWidth: '45px' }}>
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
    </div>
  );
};

export default DocumentView;