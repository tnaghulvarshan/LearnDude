import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import SourceCard from './SourceCard';

const STARTER_PROMPTS = [
  "Explain the main concepts in this chapter.",
  "What are the most important exam topics?",
  "Explain this document in simple language.",
  "What should I revise first?",
  "Give me 5 likely viva questions with answers."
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
          // Default Welcome Message
          setMessages([
            {
              role: 'assistant',
              content: `Hello! I am your **LearnDude AI Tutor** for **${documentTitle || 'this document'}**.\n\nAsk me any question, request concept explanations, or ask for exam revision tips grounded directly in your study notes!`,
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

  // 4. Handle Keydown (Enter to send, Shift+Enter for newline)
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

  if (loadingHistory) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status"></div>
        <p className="mt-2 text-muted small">Loading AI Tutor Session...</p>
      </div>
    );
  }

  return (
    <div className="card border-0 shadow-sm rounded-4 overflow-hidden" style={{ minHeight: '650px' }}>
      
      {/* Chat Header */}
      <div className="card-header bg-white border-bottom p-3 d-flex justify-content-between align-items-center">
        <div className="d-flex align-items-center gap-2">
          <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center shadow-sm" style={{ width: '38px', height: '38px' }}>
            <i className="bi bi-robot fs-5"></i>
          </div>
          <div>
            <h6 className="fw-bold mb-0 text-dark">Ask LearnDude AI Tutor</h6>
            <small className="text-success d-flex align-items-center gap-1">
              <span className="badge bg-success rounded-pill" style={{ width: '8px', height: '8px', padding: 0 }}></span>
              Grounded in Study Material
            </small>
          </div>
        </div>

        <button 
          onClick={handleClearHistory} 
          className="btn btn-sm btn-outline-secondary rounded-pill px-3"
          title="Clear Conversation"
        >
          <i className="bi bi-trash3 me-1"></i> Clear
        </button>
      </div>

      {/* Message Stream */}
      <div className="card-body p-4 overflow-auto" style={{ height: '480px', background: '#f8fafc' }}>
        
        {/* Starter Prompt Pills if short history */}
        {messages.length <= 1 && (
          <div className="mb-4">
            <p className="text-muted small fw-semibold mb-2">
              <i className="bi bi-stars text-warning me-1"></i> Suggested Questions to get started:
            </p>
            <div className="d-flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((prompt, index) => (
                <button
                  key={index}
                  onClick={() => handleSend(prompt)}
                  disabled={loading}
                  className="btn btn-outline-primary btn-sm rounded-pill text-start shadow-sm bg-white"
                  style={{ fontSize: '0.85rem' }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.map((msg, index) => {
          const isUser = msg.role === 'user';

          return (
            <div 
              key={index} 
              className={`d-flex mb-3 ${isUser ? 'justify-content-end' : 'justify-content-start'}`}
            >
              {!isUser && (
                <div 
                  className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-2 flex-shrink-0 shadow-sm"
                  style={{ width: '34px', height: '34px', marginTop: '2px' }}
                >
                  <i className="bi bi-robot small"></i>
                </div>
              )}

              <div 
                className={`p-3 rounded-4 shadow-sm ${
                  isUser 
                    ? 'bg-dark text-white' 
                    : msg.isError 
                      ? 'bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25' 
                      : 'bg-white text-dark border'
                }`}
                style={{ maxWidth: '85%', lineHeight: '1.65' }}
              >
                {/* Render Rich Markdown */}
                <div className="markdown-chat-content" style={{ fontSize: '0.94rem' }}>
                  {isUser ? (
                    <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                  ) : (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h1: ({ node, children, ...props }) => <h5 className="fw-bold mt-2 mb-2 text-primary" {...props}>{children}</h5>,
                        h2: ({ node, children, ...props }) => <h6 className="fw-bold mt-2 mb-2 text-primary" {...props}>{children}</h6>,
                        h3: ({ node, children, ...props }) => <h6 className="fw-bold mt-2 mb-1 text-dark" {...props}>{children}</h6>,
                        h4: ({ node, children, ...props }) => <h6 className="fw-bold mt-2 mb-1 text-dark" {...props}>{children}</h6>,
                        p: ({ node, ...props }) => <p className="mb-2" {...props} />,
                        ul: ({ node, ...props }) => <ul className="ps-3 mb-2" {...props} />,
                        ol: ({ node, ...props }) => <ol className="ps-3 mb-2" {...props} />,
                        li: ({ node, ...props }) => <li className="mb-1" {...props} />,
                        blockquote: ({ node, ...props }) => (
                          <blockquote className="border-start border-3 border-primary ps-3 my-2 text-muted fst-italic" {...props} />
                        ),
                        code: ({ node, inline, ...props }) =>
                          inline ? (
                            <code className="bg-light px-1 py-0.5 rounded text-danger small" {...props} />
                          ) : (
                            <pre className="bg-light p-2 rounded small overflow-auto">
                              <code {...props} />
                            </pre>
                          ),
                        table: ({ node, ...props }) => (
                          <div className="table-responsive my-2">
                            <table className="table table-sm table-bordered table-striped mb-0 small" {...props} />
                          </div>
                        ),
                        th: ({ node, ...props }) => <th className="bg-light fw-bold" {...props} />,
                        td: ({ node, ...props }) => <td {...props} />
                      }}
                    >
                      {msg.content}
                    </ReactMarkdown>
                  )}
                </div>

                {/* Sources & Citations */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2 border-top">
                    <p className="text-muted small fw-bold mb-2 d-flex align-items-center gap-1">
                      <i className="bi bi-bookmark-check-fill text-primary"></i> Verified Sources ({msg.sources.length}):
                    </p>
                    <div className="d-flex flex-column gap-1">
                      {msg.sources.map((source, sIdx) => (
                        <SourceCard key={sIdx} source={source} index={sIdx} />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isUser && (
                <div 
                  className="bg-secondary text-white rounded-circle d-flex align-items-center justify-content-center ms-2 flex-shrink-0 shadow-sm"
                  style={{ width: '34px', height: '34px', marginTop: '2px' }}
                >
                  <i className="bi bi-person small"></i>
                </div>
              )}
            </div>
          );
        })}

        {/* Loading Indicator */}
        {loading && (
          <div className="d-flex justify-content-start mb-3">
            <div 
              className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-2 flex-shrink-0 shadow-sm"
              style={{ width: '34px', height: '34px' }}
            >
              <i className="bi bi-robot small"></i>
            </div>
            <div className="p-3 bg-white rounded-4 shadow-sm border text-muted d-flex align-items-center gap-2">
              <div className="spinner-grow spinner-grow-sm text-primary" role="status"></div>
              <span className="small fw-semibold">LearnDude is searching notes & generating explanation...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="card-footer bg-white border-top p-3">
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
          <div className="input-group">
            <input
              ref={inputRef}
              type="text"
              className="form-control border-end-0 py-2 ps-3 rounded-start-pill"
              placeholder="Ask anything from this study material..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
            />
            <button
              type="submit"
              className="btn btn-primary px-4 rounded-end-pill d-flex align-items-center gap-1"
              disabled={loading || !input.trim()}
            >
              <span>Send</span>
              <i className="bi bi-send-fill ms-1"></i>
            </button>
          </div>
        </form>
        <div className="d-flex justify-content-between align-items-center mt-2 px-2">
          <small className="text-muted" style={{ fontSize: '0.75rem' }}>
            Press <strong>Enter</strong> to send &bull; <strong>Shift+Enter</strong> for newline
          </small>
          <small className="text-muted" style={{ fontSize: '0.75rem' }}>
            <i className="bi bi-shield-check text-success me-1"></i> Grounded AI Tutor &bull; Multi-Provider RAG
          </small>
        </div>
      </div>

    </div>
  );
};

export default DocumentChat;
