import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';

const Quiz = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const [selectedOption, setSelectedOption] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        const token = localStorage.getItem('token');
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
        const res = await axios.get(`${apiUrl}/api/docs/${id}/quiz`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setQuestions(res.data);
        setLoading(false);
      } catch (err) {
        toast.error("Failed to load quiz.");
        setLoading(false);
      }
    };
    fetchQuiz();
  }, [id]);

  // --- FIXED SAVE SCORE FUNCTION ---
  const saveScore = async (currentScore) => {
    try {
        const token = localStorage.getItem('token');
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
        
        // Calculate Percentage
        const percentage = Math.round((currentScore / questions.length) * 100);
        
        console.log("Saving Score:", percentage); // Debug Log

        await axios.post(`${apiUrl}/api/docs/${id}/quiz/score`, 
            { score: percentage },
            { headers: { Authorization: `Bearer ${token}` }}
        );
        toast.success("Score Saved Successfully!");
    } catch (err) {
        console.error("Failed to save score:", err);
        toast.error("Could not save score to database.");
    }
  };

  const handleOptionClick = (index) => {
    if (isAnswered) return;
    setSelectedOption(index);
    setIsAnswered(true);

    if (index === questions[currentQ].correctAnswer) {
      setScore(prev => prev + 1); // Update score immediately
      toast.success("Correct!", { duration: 1000 });
    } else {
      toast.error("Incorrect", { duration: 1000 });
    }
  };

  const handleNext = () => {
    if (currentQ < questions.length - 1) {
      setCurrentQ(currentQ + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      // Quiz Finished
      setShowResult(true);
      
      // --- FIX: Use the current 'score' state directly ---
      // Since handleOptionClick already updated it, we just send 'score'.
      saveScore(score); 
    }
  };

  if (loading) return <div className="text-center mt-5"><div className="spinner-border"></div></div>;
  if (questions.length === 0) return <div className="text-center mt-5">No questions generated.</div>;

  if (showResult) {
    const percentage = Math.round((score / questions.length) * 100);
    return (
      <div className="container py-5 text-center">
        <div className="card shadow-lg border-0 rounded-4 p-5">
          <h2 className="mb-4">Quiz Completed!</h2>
          <h1 className={`display-1 fw-bold ${percentage >= 70 ? 'text-success' : 'text-primary'}`}>
            {percentage}%
          </h1>
          <p className="fs-4 text-muted">You scored {score} out of {questions.length}</p>
          <div className="d-flex justify-content-center gap-3 mt-4">
            <button onClick={() => navigate('/tests')} className="btn btn-outline-secondary px-4">Dashboard</button>
            <button onClick={() => window.location.reload()} className="btn btn-primary px-4">Retake Quiz</button>
          </div>
        </div>
      </div>
    );
  }

  const q = questions[currentQ];

  return (
    <div className="container py-5" style={{ maxWidth: '800px' }}>
      <div className="d-flex justify-content-between mb-4">
        <h5 className="fw-bold">Question {currentQ + 1} / {questions.length}</h5>
        <span className="badge bg-light text-dark border">Score: {score}</span>
      </div>
      <div className="card shadow border-0 rounded-4 p-4 p-md-5">
        <h4 className="mb-4">{q.question}</h4>
        <div className="d-grid gap-3">
          {q.options.map((opt, i) => {
            let btnClass = "btn-outline-dark";
            if (isAnswered) {
              if (i === q.correctAnswer) btnClass = "btn-success text-white";
              else if (i === selectedOption) btnClass = "btn-danger text-white";
              else btnClass = "btn-outline-secondary opacity-50";
            }
            return (
              <button key={i} onClick={() => handleOptionClick(i)} className={`btn ${btnClass} text-start p-3`} disabled={isAnswered}>
                <span className="me-2 fw-bold">{String.fromCharCode(65 + i)}.</span> {opt}
              </button>
            );
          })}
        </div>
        {isAnswered && (
            <div className="mt-4 text-end">
                <button onClick={handleNext} className="btn btn-dark rounded-pill px-4">
                    {currentQ === questions.length - 1 ? "Finish" : "Next"} <i className="bi bi-arrow-right"></i>
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default Quiz;