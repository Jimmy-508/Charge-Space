import { useEffect, useMemo, useState } from 'react'
import { Box, CheckCircle2, HelpCircle, RefreshCw, RotateCcw, Shield, Trophy, XCircle } from 'lucide-react'
import {
  ALL_QUIZ_CATEGORIES,
  QUIZ_CATEGORY_LABELS,
  generateNextQuestion,
  type QuizCategory,
  type QuizQuestion,
} from '../data/quizGenerator'
import { calculateParticles } from '../data/scienceModels'
import { AtomModelCanvas } from '../components/AtomModelCanvas'
import { AtomicSymbolBadge } from '../components/AtomicSymbolBadge'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit09Props {
  settings: TeacherSettings
  onUpdateSettings: (patch: Partial<TeacherSettings>) => void
  resetSignal: number
}

export function Unit09QuizMode({ settings, onUpdateSettings, resetSignal }: Unit09Props) {
  const [difficulty, setDifficulty] = useState<'basic' | 'challenge'>('basic')
  const [selectedCat, setSelectedCat] = useState<QuizCategory | 'all'>('all')
  const [recentPrompts, setRecentPrompts] = useState<string[]>([])
  const [question, setQuestion] = useState<QuizQuestion>(() => generateNextQuestion([], 'all'))
  const [chosenIdx, setChosenIdx] = useState<number | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const [wrongCount, setWrongCount] = useState(0)
  const [wrongBank, setWrongBank] = useState<QuizQuestion[]>([])
  const [reviewingWrong, setReviewingWrong] = useState(false)

  useEffect(() => {
    setCorrectCount(0)
    setWrongCount(0)
    setWrongBank([])
    setReviewingWrong(false)
    const first = generateNextQuestion([], selectedCat)
    setQuestion(first)
    setRecentPrompts([first.promptZh])
    setChosenIdx(null)
    setShowHint(false)
  }, [resetSignal, selectedCat])

  const loadNext = () => {
    if (reviewingWrong && wrongBank.length > 0) {
      const [nextWrong, ...rest] = wrongBank
      setWrongBank(rest)
      setQuestion(nextWrong)
      setChosenIdx(null)
      setShowHint(false)
      if (rest.length === 0) setReviewingWrong(false)
      return
    }
    const next = generateNextQuestion(recentPrompts, selectedCat)
    setQuestion(next)
    setRecentPrompts((prev) => [...prev.slice(-14), next.promptZh])
    setChosenIdx(null)
    setShowHint(false)
  }

  const handleSelectOption = (idx: number) => {
    if (chosenIdx !== null) return
    setChosenIdx(idx)
    if (idx === question.correctIndex) {
      setCorrectCount((c) => c + 1)
    } else {
      setWrongCount((w) => w + 1)
      setWrongBank((prev) => (prev.some((q) => q.promptZh === question.promptZh) ? prev : [...prev, question]))
    }
  }

  const totalAnswered = correctCount + wrongCount
  const accuracy = totalAnswered === 0 ? 0 : Math.round((correctCount / totalAnswered) * 100)
  const isAnswered = chosenIdx !== null
  const isCorrect = chosenIdx === question.correctIndex

  const atomPreview = useMemo(() => {
    if (question.visualKind !== 'atom' || !question.visualParams) return null
    const z = Number(question.visualParams.z ?? 6)
    const a = Number(question.visualParams.a ?? 12)
    const charge = Number(question.visualParams.charge ?? 0)
    if (z < 1 || z > 20) return null
    return calculateParticles(z, a, charge)
  }, [question])

  const showModelNow = (difficulty === 'basic' && settings.showAtomModel) || isAnswered

  return (
    <div className="unit-layout unit-quiz">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>09 會考挑戰模式</h2>
          <p>對應國中教育會考十大核心能力之自編參數化練習題（免登入、隨機不重複、含逐步動畫解析）。</p>
        </div>

        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${difficulty === 'basic' ? 'is-active' : ''}`}
            onClick={() => setDifficulty('basic')}
            data-gesture-clickable="true"
          >
            <HelpCircle size={15} />
            基礎模式（顯示模型與提示）
          </button>
          <button
            type="button"
            className={`pill-btn ${difficulty === 'challenge' ? 'is-gold-active' : ''}`}
            onClick={() => setDifficulty('challenge')}
            data-gesture-clickable="true"
          >
            <Shield size={15} />
            挑戰模式（隱藏模型與提示）
          </button>
          {wrongBank.length > 0 && (
            <button
              type="button"
              className="pill-btn is-gold-active"
              onClick={() => {
                setReviewingWrong(true)
                const [first, ...rest] = wrongBank
                setWrongBank(rest)
                setQuestion(first)
                setChosenIdx(null)
                setShowHint(false)
              }}
              data-gesture-clickable="true"
            >
              <RotateCcw size={14} />
              重練錯題（{wrongBank.length} 題）
            </button>
          )}
        </div>
      </div>

      {/* Category Filter + Score Dashboard */}
      <div className="quiz-top-metrics">
        <div className="glass-card quiz-cat-bar">
          <label className="cat-select-label">
            <span>題型篩選：</span>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value as QuizCategory | 'all')}
              aria-label="選擇題型"
            >
              <option value="all">全部題型隨機出題（10 大核心＋綜合）</option>
              {ALL_QUIZ_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {QUIZ_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </label>
          <span className="self-authored-tag">自編教學練習題（非歷屆會考原題）</span>
        </div>

        <div className="glass-card quiz-score-card">
          <div className="score-pill ok">
            <CheckCircle2 size={16} /> 答對：{correctCount}
          </div>
          <div className="score-pill err">
            <XCircle size={16} /> 答錯：{wrongCount}
          </div>
          <div className="score-pill acc">
            <Trophy size={16} /> 正確率：{accuracy}%
          </div>
        </div>
      </div>

      <div className="quiz-main-grid">
        {/* Question & Options Panel */}
        <section className="glass-card quiz-question-card">
          <div className="quiz-q-meta">
            <span className="quiz-cat-badge">{QUIZ_CATEGORY_LABELS[question.category]}</span>
            {reviewingWrong && <span className="quiz-wrong-badge">錯題再練習</span>}
          </div>

          <h3 className="quiz-prompt">{question.promptZh}</h3>

          {question.symbolVisual && (
            <div className="quiz-symbol-holder">
              <AtomicSymbolBadge
                massNumber={question.symbolVisual.a}
                atomicNumber={question.symbolVisual.z}
                symbol={question.symbolVisual.symbol}
                charge={question.symbolVisual.charge}
                interactive={false}
                size="md"
              />
            </div>
          )}

          <div className="quiz-options-list">
            {question.options.map((opt, idx) => {
              const letter = ['A', 'B', 'C', 'D'][idx] ?? String(idx + 1)
              let stateClass = ''
              if (isAnswered) {
                if (idx === question.correctIndex) stateClass = 'is-correct'
                else if (idx === chosenIdx) stateClass = 'is-wrong'
              }
              return (
                <button
                  key={idx}
                  type="button"
                  className={`quiz-option-btn ${stateClass}`}
                  onClick={() => handleSelectOption(idx)}
                  disabled={isAnswered}
                  data-gesture-clickable="true"
                >
                  <span className="opt-letter">{letter}</span>
                  <span>{opt}</span>
                </button>
              )
            })}
          </div>

          <div className="quiz-actions-row">
            {difficulty === 'basic' && !isAnswered && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setShowHint((v) => !v)}
                data-gesture-clickable="true"
              >
                <HelpCircle size={15} />
                {showHint ? '隱藏提示' : '顯示解題提示'}
              </button>
            )}
            <button type="button" className="primary-btn" onClick={loadNext} data-gesture-clickable="true">
              <RefreshCw size={15} />
              {isAnswered ? '下一題' : '換一題'}
            </button>
          </div>

          {showHint && !isAnswered && (
            <div className="callout-box callout-gold">
              <strong>解題提示：</strong>
              {question.hintZh}
            </div>
          )}

          {isAnswered && (
            <div className={`quiz-feedback-box ${isCorrect ? 'is-ok' : 'is-err'}`}>
              <div className="fb-header">
                {isCorrect ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                <strong>{isCorrect ? '答對了！觀念非常清楚！' : '答錯了，一起來看逐步解析：'}</strong>
              </div>
              <ol className="fb-steps">
                {question.stepsZh.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </section>

        {/* Right: Visual Model & Animated Concept Explanation */}
        <aside className="glass-card quiz-visual-card">
          <div className="preview-header">
            <h4>{isAnswered ? '圖解與模型解析' : difficulty === 'basic' ? '輔助觀察模型（基礎模式）' : '挑戰模式（作答後顯示解析）'}</h4>
            {showModelNow && atomPreview && (
              <button
                type="button"
                className="pill-btn"
                onClick={() =>
                  onUpdateSettings({ atomViewMode: settings.atomViewMode === '3d' ? '2d' : '3d' })
                }
                data-gesture-clickable="true"
              >
                <Box size={14} />
                {settings.atomViewMode === '3d' ? '3D（切 2D）' : '2D（切 3D）'}
              </button>
            )}
          </div>

          {showModelNow && atomPreview ? (
            <div className="quiz-atom-wrap">
              <div className="quiz-atom-stage-box">
                <AtomModelCanvas
                  protons={atomPreview.protons}
                  neutrons={atomPreview.neutrons}
                  electrons={atomPreview.electrons}
                  viewMode={settings.atomViewMode}
                  showLabels={settings.showLabels}
                  nucleusExpanded
                  autoRotate={!settings.isPaused}
                  animationSpeed={settings.animationSpeed}
                  ecoMode={settings.performanceMode === 'eco'}
                />
              </div>
              <div className="heavy-element-counts">
                <span className="count-pill proton">質子 +：{atomPreview.protons}</span>
                <span className="count-pill neutron">中子 0：{atomPreview.neutrons}</span>
                <span className="count-pill electron">電子 −：{atomPreview.electrons}</span>
              </div>
            </div>
          ) : showModelNow && question.visualKind === 'induction' ? (
            <div className="quiz-concept-diagram">
              <div className="diag-box">
                <div className="diag-rod">{Number(question.visualParams?.rodCharge ?? -6) < 0 ? '負電棒 (−)' : '正電棒 (+)'}</div>
                <div className="diag-arrow">⟶ 靠近 ⟶</div>
                <div className="diag-sphere">
                  <span>近端：{Number(question.visualParams?.rodCharge ?? -6) < 0 ? '+' : '−'}</span>
                  <span>遠端：{Number(question.visualParams?.rodCharge ?? -6) < 0 ? '−' : '+'}</span>
                </div>
              </div>
              <p className="muted-hint">導體自由電子受靜電力移動；正離子固定不動；近端異性吸引力大於遠端排斥力。</p>
            </div>
          ) : showModelNow && question.visualKind === 'friction' ? (
            <div className="quiz-concept-diagram">
              <div className="diag-box">
                <div className="diag-sphere">失電子 → 帶正電 (+)</div>
                <div className="diag-arrow">e⁻ 轉移 ⟶</div>
                <div className="diag-sphere">得電子 → 帶負電 (−)</div>
              </div>
              <p className="muted-hint">摩擦起電總淨電荷守恆為 0，電子不會憑空產生或消失。</p>
            </div>
          ) : showModelNow && question.visualKind === 'force' ? (
            <div className="quiz-concept-diagram">
              <div className="diag-box">
                <div className="diag-sphere">q₁ = {question.visualParams?.q1}</div>
                <div className="diag-arrow">F₁₂ = F₂₁ ∝ |q₁q₂|/r²</div>
                <div className="diag-sphere">q₂ = {question.visualParams?.q2}</div>
              </div>
              <p className="muted-hint">同性相斥、異性相吸，兩帶電體互施靜電力大小永遠相等、方向相反。</p>
            </div>
          ) : (
            <div className="quiz-locked-visual">
              <Shield size={36} />
              <p>挑戰模式作答中，先憑觀念選出答案，作答後立即展開模型與逐步解析！</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
