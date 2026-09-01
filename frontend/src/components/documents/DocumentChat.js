import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import SourceCard from './SourceCard';

const STARTER_PROMPTS = [
  { label: "Explain Main Concepts", prompt: "Explain the main concepts in this chapter in clear detail with examples." },
  { label: "Top Exam Topics", prompt: "What are the most important exam questions and topics from this document?" },
  { label: "Simple Summary", prompt: "Explain this document in simple, easy-to-understand language." },
  { label: "Viva / Oral Prep", prompt: "Give me 5 likely viva / oral examination questions with answers." }
];

const DocumentChat = ({ documentId, documentTitle }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';

  // 1. Fetch Conversation History on Mount
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`${apiUrl}/api/docs/${documentId}/conversation`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (res.data?.conversation?.messages?.length > 0) {
          setMessages(res.data.conversation.messages);
          setConversationId(res.data.conversation._id);
        } else {
          setMessages([
            {
              role: 'assistant',
              content: `Hello! I am your **LearnDude AI Tutor** for **${documentTitle || 'this document'}**.\n\nAsk me any concept explanation, request exam tips, or ask for clarifications grounded directly in your uploaded study material!`,
              sources: [],
              timestamp: new Date()
            }
          ]);
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
      } finally {
        setLoadingHistory(false);
      }
    };

    fetchHistory();
  }, [documentId, documentTitle, apiUrl]);

  // 2. Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // 3. Send Question to RAG Engine
  const handleSend = async (customPrompt) => {
    const questionToSend = customPrompt || input;
    if (!questionToSend || !questionToSend.trim() || loading) return;

    const userMessage = {
      role: 'user',
      content: questionToSend.trim(),
      sources: [],
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!customPrompt) setInput('');
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `${apiUrl}/api/docs/${documentId}/ask`,
        {
          question: questionToSend.trim(),
          conversationId: conversationId
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.data.success) {
        const botMessage = {
          role: 'assistant',
          content: res.data.answer,
          sources: res.data.sources || [],
          timestamp: new Date()
        };

        if (res.data.conversationId) {
          setConversationId(res.data.conversationId);
        }

        setMessages((prev) => [...prev, botMessage]);
      } else {
        toast.error(res.data.message || 'Failed to get answer');
      }
    } catch (err) {
      console.error('RAG Query Error:', err);
      const errorMsg = err.response?.data?.message || 'AI Tutor temporarily unavailable. Please try again.';
      toast.error(errorMsg);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `⚠️ **Error**: ${errorMsg}`,
          sources: [],
          timestamp: new Date(),
          isError: true
        }
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  // 4. Handle Keydown
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 5. Clear Conversation
  const handleClearHistory = async () => {
    if (!window.confirm('Are you sure you want to clear this conversation history?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${apiUrl}/api/docs/${documentId}/conversation`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessages([
        {
          role: 'assistant',
          content: `Chat history cleared. What would you like to learn about **${documentTitle}**?`,
          sources: [],
          timestamp: new Date()
        }
      ]);
      setConversationId(null);
      toast.success('Conversation cleared');
    } catch (err) {
      toast.error('Failed to clear conversation');
    }
  };

  // Helper to format inline citations like [Page 1 - ...] nicely
  const formatAssistantContent = (rawText) => {
    if (!rawText) return '';
    return rawText;
  };

  if (loadingHistory) {
    return (
      <div className="card border-0 shadow-sm rounded-4 p-5 text-center bg-white">
        <div className="spinner-border text-primary mx-auto mb-3" role="status"></div>
        <h6 className="fw-semibold text-dark mb-1">Loading AI Tutor Session...</h6>
        <p className="text-muted small mb-0">Connecting to Pinecone vector store &amp; model</p>
      </div>
    );
  }

  return (
    <div className="card border-0 shadow-sm rounded-4 overflow-hidden bg-white" style={{ minHeight: '680px' }}>
      
      {/* 1. CHAT HEADER */}
      <div className="card-header bg-white border-bottom px-4 py-3 d-flex justify-content-between align-items-center">
        <div className="d-flex align-items-center gap-3">
          <div 
            className="text-white rounded-3 d-flex align-items-center justify-content-center shadow-sm" 
            style={{ width: '42px', height: '42px', background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' }}
          >
            <i className="bi bi-robot fs-5"></i>
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold mb-0 text-dark">LearnDude AI Tutor</h6>
              <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 rounded-pill px-2.5 py-0.5" style={{ fontSize: '0.72rem' }}>
                <i className="bi bi-shield-check me-1"></i>Grounded
              </span>
            </div>
            <small className="text-muted d-block text-truncate" style={{ maxWidth: '380px' }}>
              Document: {documentTitle}
            </small>
          </div>
        </div>

        <button 
          onClick={handleClearHistory} 
          className="btn btn-sm btn-outline-secondary rounded-pill px-3 py-1 text-nowrap"
          title="Clear Conversation History"
        >
          <i className="bi bi-trash3 me-1.5"></i> Clear Chat
        </button>
      </div>

      {/* 2. CHAT MESSAGE STREAM */}
      <div 
        className="card-body p-4 overflow-auto text-start" 
        style={{ height: '520px', background: '#f8fafc' }}
      >
        
        {/* Starter Suggestion Pills if Conversation is fresh */}
        {messages.length <= 1 && (
          <div className="mb-4 p-3.5 bg-white rounded-4 border shadow-sm">
            <p className="text-dark small fw-bold mb-2.5 d-flex align-items-center gap-1.5">
              <i className="bi bi-stars text-warning"></i> Quick prompts to explore this document:
            </p>
            <div className="row g-2">
              {STARTER_PROMPTS.map((item, index) => (
                <div key={index} className="col-sm-6">
                  <button
                    onClick={() => handleSend(item.prompt)}
                    disabled={loading}
                    className="btn btn-light btn-sm w-100 rounded-3 text-start p-2.5 border text-dark fw-medium shadow-none d-flex align-items-center justify-content-between hover-lift"
                    style={{ fontSize: '0.85rem', background: '#ffffff' }}
                  >
                    <span>{item.label}</span>
                    <i className="bi bi-arrow-right-short text-primary fs-5"></i>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Render Conversation Messages */}
        {messages.map((msg, index) => {
          const isUser = msg.role === 'user';

          return (
            <div 
              key={index} 
              className={`d-flex mb-4 ${isUser ? 'justify-content-end' : 'justify-content-start'}`}
            >
              {/* Tutor Avatar */}
              {!isUser && (
                <div 
                  className="rounded-circle d-flex align-items-center justify-content-center me-3 flex-shrink-0 shadow-sm text-white"
                  style={{ width: '38px', height: '38px', background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)', marginTop: '2px' }}
                >
                  <i className="bi bi-robot small"></i>
                </div>
              )}

              {/* Message Bubble Card */}
              <div 
                className="text-start shadow-sm"
                style={{ 
                  maxWidth: isUser ? '75%' : '88%',
                  borderRadius: isUser ? '20px 20px 4px 20px' : '4px 20px 20px 20px',
                  padding: isUser ? '12px 18px' : '20px 24px',
                  background: isUser 
                    ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' 
                    : '#ffffff',
                  color: isUser ? '#ffffff' : '#1e293b',
                  border: isUser ? 'none' : '1px solid #e2e8f0'
                }}
              >
                {/* User Text */}
                {isUser ? (
                  <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.96rem', lineHeight: '1.6' }}>
                    {msg.content}
                  </div>
                ) : (
                  /* Assistant Markdown */
                  <div className="markdown-tutor-content text-start" style={{ fontSize: '0.96rem', lineHeight: '1.75' }}>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h1: ({ children }) => <h5 className="fw-bold mt-2 mb-2.5 text-primary text-start border-bottom pb-1">{children}</h5>,
                        h2: ({ children }) => <h6 className="fw-bold mt-2.5 mb-2 text-primary text-start">{children}</h6>,
                        h3: ({ children }) => <h6 className="fw-bold mt-3 mb-2 text-dark text-start" style={{ color: '#0f172a' }}>{children}</h6>,
                        h4: ({ children }) => <h6 className="fw-bold mt-2.5 mb-1.5 text-dark text-start">{children}</h6>,
                        p: ({ children }) => <p className="mb-2.5 text-start" style={{ color: '#334155' }}>{children}</p>,
                        ul: ({ children }) => <ul className="ps-0 mb-3 list-unstyled d-flex flex-column gap-2 text-start">{children}</ul>,
                        ol: ({ children }) => <ol className="ps-3 mb-3 text-start" style={{ color: '#334155' }}>{children}</ol>,
                        li: ({ children }) => (
                          <li className="d-flex align-items-start gap-2.5 p-2 rounded-3 text-start" style={{ background: '#f8fafc', border: '1px solid #f1f5f9' }}>
                            <span className="text-primary mt-1 fw-bold" style={{ fontSize: '0.75rem' }}>&#9679;</span>
                            <div className="flex-grow-1" style={{ color: '#334155' }}>{children}</div>
                          </li>
                        ),
                        strong: ({ children }) => <strong className="fw-bold text-dark">{children}</strong>,
                        blockquote: ({ children }) => (
                          <blockquote className="border-start border-3 border-primary ps-3 my-2 text-muted fst-italic text-start">
                            {children}
                          </blockquote>
                        ),
                        code: ({ inline, children }) =>
                          inline ? (
                            <code className="bg-light px-1.5 py-0.5 rounded text-danger small">{children}</code>
                          ) : (
                            <pre className="bg-dark text-light p-3 rounded-3 small overflow-auto my-2 text-start">
                              <code>{children}</code>
                            </pre>
                          ),
                        table: ({ children }) => (
                          <div className="table-responsive my-2">
                            <table className="table table-sm table-bordered table-striped mb-0 small text-start">{children}</table>
                          </div>
                        )
                      }}
                    >
                      {formatAssistantContent(msg.content)}
                    </ReactMarkdown>
                  </div>
                )}

                {/* Sources & Citations Box */}
                {!isUser && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3.5 pt-3 border-top text-start">
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <span className="text-muted small fw-bold d-flex align-items-center gap-1.5">
                        <i className="bi bi-bookmark-check-fill text-primary"></i> Verified Source Citations ({msg.sources.length})
                      </span>
                    </div>
                    <div className="d-flex flex-column gap-1.5">
                      {msg.sources.map((source, sIdx) => (
                        <SourceCard key={sIdx} source={source} index={sIdx} />
                      ))}
                    </div>
                  </div>
                )}

              </div>

              {/* User Avatar */}
              {isUser && (
                <div 
                  className="rounded-circle d-flex align-items-center justify-content-center ms-3 flex-shrink-0 shadow-sm text-white"
                  style={{ width: '38px', height: '38px', background: '#1e293b', marginTop: '2px' }}
                >
                  <i className="bi bi-person-fill small"></i>
                </div>
              )}

            </div>
          );
        })}

        {/* Live Loading Indicator */}
        {loading && (
          <div className="d-flex justify-content-start mb-3 text-start">
            <div 
              className="rounded-circle d-flex align-items-center justify-content-center me-3 flex-shrink-0 shadow-sm text-white"
              style={{ width: '38px', height: '38px', background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' }}
            >
              <i className="bi bi-robot small"></i>
            </div>
            <div className="p-3 bg-white rounded-4 shadow-sm border text-muted d-flex align-items-center gap-3">
              <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
              <span className="small fw-semibold text-dark">Searching notes in Pinecone &amp; formulating explanation...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 3. INPUT PROMPT BAR */}
      <div className="card-footer bg-white border-top p-3.5 text-start">
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
          <div 
            className="input-group p-1 bg-white border rounded-pill shadow-sm d-flex align-items-center"
            style={{ borderColor: '#cbd5e1' }}
          >
            <input
              ref={inputRef}
              type="text"
              className="form-control border-0 bg-transparent py-2.5 ps-3.5 text-start shadow-none"
              placeholder="Ask any question about your study material..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              style={{ fontSize: '0.96rem' }}
            />
            <button
              type="submit"
              className="btn btn-primary rounded-pill px-4 py-2 d-flex align-items-center gap-2 fw-semibold shadow-sm"
              disabled={loading || !input.trim()}
              style={{ background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' }}
            >
              <span>Ask</span>
              <i className="bi bi-send-fill small"></i>
            </button>
          </div>

          <div className="d-flex justify-content-between align-items-center mt-2.5 px-3 text-muted small" style={{ fontSize: '0.78rem' }}>
            <span>Press <kbd className="bg-light text-dark border px-1.5 py-0.5 rounded">Enter</kbd> to send &bull; <kbd className="bg-light text-dark border px-1.5 py-0.5 rounded">Shift + Enter</kbd> for newline</span>
            <span className="text-success fw-medium"><i className="bi bi-shield-check me-1"></i>100% Grounded in Study Notes</span>
          </div>
        </form>
      </div>

    </div>
  );
};

export default DocumentChat;
