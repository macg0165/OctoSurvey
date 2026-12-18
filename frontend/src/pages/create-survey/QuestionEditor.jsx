function QuestionEditor({
  question,
  index,
  totalQuestions,
  errors,
  disabled,
  onTextChange,
  onOptionChange,
  onAddOption,
  onRemoveOption,
  onMove,
  onRemove,
}) {
  const questionNumber = index + 1
  const inputId = `question-text-${question.id}`
  const hasError = Boolean(errors.text || errors.options)
  const canReorder = totalQuestions > 1
  const canRemoveQuestion = totalQuestions > 1
  const canRemoveOption = question.options.length > 2

  return (
    <div className={`question-card${hasError ? ' question-card-invalid' : ''}`}>
      <div className="question-card-header">
        <span className="question-number">Question {questionNumber}</span>

        <div className="question-controls">
          {canReorder && (
            <>
              <button
                type="button"
                className="btn-icon"
                onClick={() => onMove(index, -1)}
                disabled={disabled || index === 0}
                aria-label={`Move question ${questionNumber} up`}
                title="Move up"
              >
                ↑
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => onMove(index, 1)}
                disabled={disabled || index === totalQuestions - 1}
                aria-label={`Move question ${questionNumber} down`}
                title="Move down"
              >
                ↓
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-remove-danger"
            onClick={() => onRemove(question.id)}
            disabled={disabled || !canRemoveQuestion}
            aria-label={`Remove question ${questionNumber}`}
          >
            Remove
          </button>
        </div>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor={inputId}>
          Question Prompt
        </label>
        <input
          id={inputId}
          type="text"
          className={`text-input${errors.text ? ' input-invalid' : ''}`}
          value={question.text}
          onChange={(event) => onTextChange(question.id, event.target.value)}
          placeholder="e.g. How satisfied are you with our service?"
          disabled={disabled}
          autoComplete="off"
        />
        {errors.text && (
          <p className="field-error" role="alert">
            {errors.text}
          </p>
        )}
      </div>

      <div className="options-editor">
        <div className="options-header">
          <span className="field-label">Answer Options</span>
          <span className="field-hint">Multiple choice · at least 2 options</span>
        </div>

        {question.options.map((option, optionIndex) => {
          const optionNumber = optionIndex + 1
          const isBlankInvalid = Boolean(errors.options && !option.value.trim())

          return (
            <div key={option.id} className="option-row">
              <span className="option-marker" aria-hidden="true" />
              <input
                type="text"
                className={`text-input${isBlankInvalid ? ' input-invalid' : ''}`}
                value={option.value}
                onChange={(event) =>
                  onOptionChange(question.id, option.id, event.target.value)
                }
                placeholder={`Option ${optionNumber}`}
                aria-label={`Question ${questionNumber}, Option ${optionNumber}`}
                disabled={disabled}
                autoComplete="off"
              />
              <button
                type="button"
                className="btn-icon btn-remove-danger"
                onClick={() => onRemoveOption(question.id, option.id)}
                disabled={disabled || !canRemoveOption}
                aria-label={`Remove option ${optionNumber} from question ${questionNumber}`}
                title="Remove option"
              >
                ×
              </button>
            </div>
          )
        })}

        {errors.options && (
          <p className="field-error" role="alert">
            {errors.options}
          </p>
        )}

        <div className="add-option-row">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onAddOption(question.id)}
            disabled={disabled}
          >
            + Add Option
          </button>
        </div>
      </div>
    </div>
  )
}

export default QuestionEditor
