let nextClientId = 1

function generateId(prefix) {
  nextClientId += 1
  return `${prefix}-${nextClientId}`
}

export function createOption(value = '') {
  return { id: generateId('opt'), value }
}

export function createEmptyQuestion() {
  return {
    id: generateId('q'),
    text: '',
    type: 'multiple-choice',
    options: [createOption(), createOption()],
  }
}

export function moveItem(items, fromIndex, toIndex) {
  if (toIndex < 0 || toIndex >= items.length) return items
  const copy = [...items]
  const [moved] = copy.splice(fromIndex, 1)
  copy.splice(toIndex, 0, moved)
  return copy
}

export function validateQuestion(question) {
  const errors = {}

  if (!question.text.trim()) {
    errors.text = 'Please enter a question prompt.'
  }

  const trimmed = question.options.map((opt) => opt.value.trim())
  const nonEmpty = trimmed.filter(Boolean)

  if (nonEmpty.length < 2) {
    errors.options = 'Please provide at least 2 answer options.'
  } else if (trimmed.some((opt) => !opt)) {
    errors.options = 'Please fill in or remove any blank options.'
  } else {
    const uniqueCount = new Set(nonEmpty.map((opt) => opt.toLowerCase())).size
    if (uniqueCount !== nonEmpty.length) {
      errors.options = 'Answer options must be unique.'
    }
  }

  return errors
}

export function validateSurveyForm(title, questions) {
  const titleError = title.trim() ? '' : 'Please enter a title for your survey.'
  const questionErrors = {}

  for (const question of questions) {
    const errors = validateQuestion(question)
    if (errors.text || errors.options) {
      questionErrors[question.id] = errors
    }
  }

  const hasErrors = Boolean(titleError) || Object.keys(questionErrors).length > 0
  return { hasErrors, titleError, questionErrors }
}

export function buildSurveyPayload(title, questions) {
  return {
    title: title.trim(),
    questions: questions.map((question, index) => ({
      questionId: `q${index + 1}`,
      text: question.text.trim(),
      type: 'multiple-choice',
      options: question.options.map((opt) => opt.value.trim()),
    })),
  }
}
