import { useEffect, useState } from 'react'

const COPY_BUTTON_LABELS = {
  idle: 'Copy Link',
  copied: 'Copied!',
  failed: 'Copy Failed',
}

function SurveyCreatedCard({ survey, onTakeSurvey, onCreateAnother }) {
  const [copyStatus, setCopyStatus] = useState('idle')

  const surveyPath = survey.surveyId
    ? `/s/${encodeURIComponent(survey.surveyId)}`
    : ''
  const shareUrl =
    survey.shareUrl && /^https?:\/\//i.test(survey.shareUrl)
      ? survey.shareUrl
      : surveyPath
        ? `${window.location.origin}${surveyPath}`
        : ''
  const questions = survey.questions || []

  useEffect(() => {
    if (copyStatus === 'idle') return
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2500)
    return () => window.clearTimeout(timer)
  }, [copyStatus])

  async function handleCopyLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <section className="page create-survey-page">
      <div className="survey-card confirmation-card" role="status" aria-live="polite">
        <div className="confirmation-badge" aria-hidden="true">
          ✓
        </div>
        <h1>Survey Created!</h1>
        <p className="survey-subtitle">
          {survey.message || 'Your survey is ready to share.'}
        </p>

        <div className="confirmation-details">
          <div className="detail-row">
            <span className="detail-label">Title</span>
            <span className="detail-value">{survey.title}</span>
          </div>

          {survey.surveyId && (
            <div className="detail-row">
              <span className="detail-label">Survey ID</span>
              <code className="detail-code">{survey.surveyId}</code>
            </div>
          )}

          {shareUrl && (
            <div className="share-link-box">
              <label className="field-label" htmlFor="share-link-input">
                Share Link
              </label>
              <div className="share-link-row">
                <input
                  id="share-link-input"
                  type="text"
                  className="text-input share-link-input"
                  value={shareUrl}
                  readOnly
                  onFocus={(event) => event.target.select()}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleCopyLink}
                >
                  {COPY_BUTTON_LABELS[copyStatus]}
                </button>
              </div>
            </div>
          )}
        </div>

        {questions.length > 0 && (
          <div className="summary-list">
            <h2>Questions ({questions.length})</h2>
            {questions.map((question, index) => (
              <div
                key={question.questionId || `${question.text}-${index}`}
                className="summary-item"
              >
                <p className="summary-question">
                  {index + 1}. {question.text}
                </p>
                {Array.isArray(question.options) && question.options.length > 0 && (
                  <ul className="summary-options">
                    {question.options.map((option, optionIndex) => (
                      <li key={`${option}-${optionIndex}`}>{option}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="action-row">
          {surveyPath && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onTakeSurvey(surveyPath)}
            >
              Take Survey
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCreateAnother}
          >
            Create Another Survey
          </button>
        </div>
      </div>
    </section>
  )
}

export default SurveyCreatedCard
