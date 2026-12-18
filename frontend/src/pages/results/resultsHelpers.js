export function extractSurveyId(rawInput) {
  const trimmed = rawInput.trim()
  if (!trimmed) return ''

  try {
    const url = new URL(trimmed)
    const fromQuery = url.searchParams.get('surveyId')
    if (fromQuery?.trim()) {
      return fromQuery.trim()
    }
    const pathMatch = url.pathname.match(/\/(?:s|take-survey|results)\/([^/]+)\/?$/)
    if (pathMatch?.[1]) {
      return decodeURIComponent(pathMatch[1]).trim()
    }
  } catch {
    const queryMatch = trimmed.match(/[?&]surveyId=([^&]+)/)
    if (queryMatch?.[1]) {
      return decodeURIComponent(queryMatch[1]).trim()
    }
    const relativeMatch = trimmed.match(/(?:^|\/)(?:s|take-survey|results)\/([^/?#]+)\/?$/)
    if (relativeMatch?.[1]) {
      return decodeURIComponent(relativeMatch[1]).trim()
    }
  }

  return trimmed
}

function buildOptionStats(optionLabels, answerCounts) {
  const countsMap = answerCounts && typeof answerCounts === 'object' ? answerCounts : {}
  const orderedLabels = [...optionLabels]

  for (const label of Object.keys(countsMap)) {
    if (!orderedLabels.includes(label)) {
      orderedLabels.push(label)
    }
  }

  const rawOptions = orderedLabels.map((label) => ({
    label,
    count: Number(countsMap[label]) || 0,
  }))

  const totalVotes = rawOptions.reduce((sum, opt) => sum + opt.count, 0)
  const highestCount = rawOptions.reduce((max, opt) => Math.max(max, opt.count), 0)

  const options = rawOptions.map((opt) => ({
    ...opt,
    percentage: totalVotes > 0 ? Math.round((opt.count / totalVotes) * 100) : 0,
    isLeading: highestCount > 0 && opt.count === highestCount,
  }))

  return { options, totalVotes }
}

export function buildQuestionResults(survey, resultsData) {
  const resultsByQuestionId = new Map(
    (resultsData?.results || []).map((entry) => [entry.questionId, entry.answers])
  )

  const seenQuestionIds = new Set()
  const merged = []

  for (const question of survey?.questions || []) {
    seenQuestionIds.add(question.questionId)
    const answerCounts = resultsByQuestionId.get(question.questionId)
    const { options, totalVotes } = buildOptionStats(question.options || [], answerCounts)

    merged.push({
      questionId: question.questionId,
      text: question.text || question.questionId,
      options,
      totalVotes,
    })
  }

  for (const entry of resultsData?.results || []) {
    if (seenQuestionIds.has(entry.questionId)) continue
    const { options, totalVotes } = buildOptionStats([], entry.answers)
    merged.push({
      questionId: entry.questionId,
      text: entry.questionId,
      options,
      totalVotes,
    })
  }

  return merged
}
