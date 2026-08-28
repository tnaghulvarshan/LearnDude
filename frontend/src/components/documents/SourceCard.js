import React, { useState } from 'react';

const SourceCard = ({ source, index }) => {
  const [expanded, setExpanded] = useState(false);

  if (!source) return null;

  const scorePercent = source.similarityScore
    ? Math.round(source.similarityScore * 100)
    : null;

  return (
    <div className="card border-0 bg-light bg-opacity-75 shadow-sm rounded-3 mb-2 text-start transition-all">
      <div 
        className="card-body p-3 cursor-pointer d-flex justify-content-between align-items-center"
        onClick={() => setExpanded(!expanded)}
        style={{ cursor: 'pointer' }}
      >
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="badge bg-primary bg-opacity-10 text-primary fw-semibold px-2 py-1">
            <i className="bi bi-file-earmark-text me-1"></i>
            Page {source.pageNumber || 1}
          </span>
          
          <span className="fw-semibold text-dark small text-truncate" style={{ maxWidth: '280px' }}>
            {source.sectionTitle || 'Study Section'}
          </span>

          {scorePercent && (
            <span className="badge bg-success bg-opacity-10 text-success small">
              {scorePercent}% match
            </span>
          )}
        </div>

        <button 
          type="button" 
          className="btn btn-sm btn-link text-muted p-0 text-decoration-none"
          aria-label="Toggle citation details"
        >
          <i className={`bi ${expanded ? 'bi-chevron-up' : 'bi-chevron-down'}`}></i>
        </button>
      </div>

      {expanded && (
        <div className="card-footer bg-white border-top-0 pt-0 pb-3 px-3">
          <div className="p-2 bg-light rounded text-muted small fst-italic border-start border-3 border-primary">
            "{source.snippet || 'Referenced study chunk.'}"
          </div>
        </div>
      )}
    </div>
  );
};

export default SourceCard;
