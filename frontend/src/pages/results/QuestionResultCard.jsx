function QuestionResultCard({ question, index }) {
  const questionNumber = index + 1
  const voteLabel = `${question.totalVotes} ${question.totalVotes === 1 ? 'vote' : 'votes'}`

  return (
    <article className="question-result-card">
      <div className="question-result-header">
        <div>
          <span className="question-number">Question {questionNumber}</span>
          <h2 className="question-title">{question.text}</h2>
        </div>
        <span className="question-votes">{voteLabel}</span>
      </div>

      {question.options.length === 0 ? (
        <p className="survey-meta">No answer options recorded for this question.</p>
      ) : (
        <ul className="result-bars">
          {question.options.map((option) => (
            <li key={option.label} className="result-bar-item">
              <div className="result-bar-top">
                <span className="result-option-label">
                  {option.label}
                  {option.isLeading && <span className="leading-badge">Top</span>}
                </span>
                <span className="result-option-stats">
                  <strong>{option.count}</strong> ({option.percentage}%)
                </span>
              </div>

              <div
                className="result-bar-track"
                role="progressbar"
                aria-label={`${option.label}: ${option.percentage}%`}
                aria-valuenow={option.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`result-bar-fill${option.isLeading ? ' result-bar-fill-leading' : ''}`}
                  style={{ width: `${option.percentage}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

export default QuestionResultCard
