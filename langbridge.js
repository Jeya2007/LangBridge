// langbridge.js — shared pure logic module, importable by tests

const BOOKMARKS_KEY = "langbridge_bookmarks";

function _loadBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (raw === null) throw new Error("null");
    return JSON.parse(raw);
  } catch {
    localStorage.setItem(BOOKMARKS_KEY, "[]");
    return [];
  }
}

/**
 * Pure function that filters a terms array based on search, category, and bookmark state.
 * All active filters are applied as an intersection.
 *
 * @param {object[]} terms - Full array of term objects
 * @param {string} searchQuery - Current search bar value
 * @param {string} activeCategory - Selected category, or "All"
 * @param {boolean} bookmarksViewActive - Whether the bookmarks tab is active
 * @param {string[]} bookmarkedIds - Array of bookmarked term IDs
 * @returns {object[]} Filtered array of terms (no mutation)
 */
export function filterTerms(terms, searchQuery, activeCategory, bookmarksViewActive, bookmarkedIds) {
  let result = terms;

  if (bookmarksViewActive) {
    result = result.filter(t => bookmarkedIds.includes(t.id));
  }

  if (activeCategory !== "All") {
    result = result.filter(t => t.category === activeCategory);
  }

  const query = searchQuery.trim();
  if (query.length > 0) {
    const lower = query.toLowerCase();
    result = result.filter(t =>
      t.name.toLowerCase().includes(lower) ||
      t.definition.toLowerCase().includes(lower)
    );
  }

  return result;
}

/**
 * Returns the initial quiz state for a given term.
 * @param {string} termId
 * @returns {{ answers: [null, null], locked: [false, false] }}
 */
export function initQuizState(termId) {
  return { answers: [null, null], locked: [false, false] };
}

/**
 * Records an answer for a quiz question, returning a new state object.
 * If the question is already locked, returns the state unchanged.
 * Does not mutate the input.
 *
 * @param {object} quizState - Full quiz state map keyed by termId
 * @param {string} termId
 * @param {number} questionIndex - 0 or 1
 * @param {number} selectedIndex - Index of the selected option
 * @returns {object} New quiz state map
 */
export function recordAnswer(quizState, termId, questionIndex, selectedIndex) {
  const termState = quizState[termId] || initQuizState(termId);

  if (termState.locked[questionIndex]) {
    return quizState;
  }

  const newAnswers = [...termState.answers];
  const newLocked = [...termState.locked];
  newAnswers[questionIndex] = selectedIndex;
  newLocked[questionIndex] = true;

  return {
    ...quizState,
    [termId]: { answers: newAnswers, locked: newLocked },
  };
}

/**
 * Calculates the quiz score for a term.
 * Returns "X / 2" where X is the number of correct answers.
 * Returns null if either question is unanswered.
 *
 * @param {object} quizState - Full quiz state map keyed by termId
 * @param {string} termId
 * @param {object} term - Term object with quiz array
 * @returns {string|null}
 */
export function calcQuizScore(quizState, termId, term) {
  const termState = quizState[termId];
  if (!termState) return null;

  const { answers } = termState;
  if (answers[0] === null || answers[1] === null) return null;

  const score = answers.reduce((count, answer, i) =>
    count + (answer === term.quiz[i].correctIndex ? 1 : 0), 0);

  return `${score} / 2`;
}

/**
 * Renders a term card as an HTML string.
 *
 * @param {object} term - Term object
 * @param {object} quizState - Full quiz state map keyed by termId
 * @param {boolean} isBookmarked - Whether this term is bookmarked
 * @returns {string} HTML string for the card
 */
export function renderCard(term, quizState, isBookmarked) {
  const { id, name, difficulty, definition, tamilExplanation, tamilAnalogy, quiz } = term;
  const termState = quizState[id] || initQuizState(id);
  const score = calcQuizScore(quizState, id, term);
  const bookmarkIcon = isBookmarked ? "★" : "☆";

  const quizSections = quiz.map((q, i) => {
    const locked = termState.locked[i];
    const buttons = q.options.map((opt, j) => {
      let cls = "quiz-option";
      if (locked) {
        cls += j === q.correctIndex ? " correct" : " incorrect";
      }
      const disabledAttr = locked ? " disabled" : "";
      return `<button class="${cls}" data-term-id="${id}" data-question="${i}" data-option="${j}"${disabledAttr}>${opt}</button>`;
    }).join("");
    return `<fieldset><legend>${q.question}</legend>${buttons}</fieldset>`;
  }).join("");

  const scoreLine = score !== null ? `<p class="quiz-score">Score: ${score}</p>` : "";

  return `<article data-id="${id}">
  <h2>${name}</h2>
  <span class="badge badge--${difficulty}">${difficulty}</span>
  <button class="bookmark-btn" aria-label="Bookmark ${name}" data-id="${id}">${bookmarkIcon}</button>
  <p class="definition">${definition}</p>
  <p class="tamil-explanation">${tamilExplanation || ""}</p>
  <p class="tamil-analogy">${tamilAnalogy || ""}</p>
  <section class="quiz">${quizSections}${scoreLine}</section>
</article>`;
}

export const BookmarkStore = {
  _ids: _loadBookmarks(),

  getAll() {
    return [...this._ids];
  },

  add(id) {
    if (!this._ids.includes(id)) {
      this._ids.push(id);
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(this._ids));
    }
  },

  remove(id) {
    this._ids = this._ids.filter(x => x !== id);
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(this._ids));
  },

  has(id) {
    return this._ids.includes(id);
  },
};
