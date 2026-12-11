import { ELEMENTS, getElementByZ } from './elements'
import {
  ALL_ISOTOPES,
  COMMON_IONS,
  FRICTION_PAIRS,
  calculateParticles,
  formatChargeSuperscript,
} from './scienceModels'

export type QuizCategory =
  | 'symbol-to-particles'
  | 'particles-to-symbol'
  | 'z-to-element'
  | 'period-group'
  | 'isotopes'
  | 'ion-charge'
  | 'electron-transfer'
  | 'friction'
  | 'coulomb-force'
  | 'induction'
  | 'comprehensive'

export const QUIZ_CATEGORY_LABELS: Record<QuizCategory, string> = {
  'symbol-to-particles': '1. 原子符號判讀粒子數',
  'particles-to-symbol': '2. 粒子數反推原子符號',
  'z-to-element': '3. 由原子序尋找元素',
  'period-group': '4. 判斷週期與族',
  isotopes: '5. 同位素判別',
  'ion-charge': '6. 正負離子與電中性',
  'electron-transfer': '7. 電子轉移方向',
  friction: '8. 摩擦起電帶電狀態',
  'coulomb-force': '9. 靜電吸引與排斥',
  induction: '10. 靜電感應電荷分布',
  comprehensive: '進階綜合題',
}

export interface QuizQuestion {
  id: string
  category: QuizCategory
  promptZh: string
  /** Optional rich atomic symbol visual header */
  symbolVisual?: { a: number; z: number; symbol: string; charge: number }
  /** Optional static visual hint / diagram tag */
  visualKind?: 'atom' | 'friction' | 'force' | 'induction' | 'periodic'
  visualParams?: Record<string, string | number>
  options: string[]
  correctIndex: number
  hintZh: string
  stepsZh: string[]
  isSelfAuthored: true
}

function shuffle<T>(arr: T[], rng = Math.random): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function pick<T>(arr: T[], rng = Math.random): T {
  return arr[Math.floor(rng() * arr.length)]
}

function makeOptions(correct: string, distractors: string[], rng = Math.random): { options: string[]; correctIndex: number } {
  const uniqueDistractors = Array.from(new Set(distractors.filter((d) => d !== correct))).slice(0, 3)
  const mixed = shuffle([correct, ...uniqueDistractors], rng)
  return { options: mixed, correctIndex: mixed.indexOf(correct) }
}

const SYMBOL_POOL: Array<{ z: number; a: number; charge: number }> = [
  { z: 11, a: 23, charge: 1 },
  { z: 12, a: 24, charge: 2 },
  { z: 13, a: 27, charge: 3 },
  { z: 17, a: 35, charge: -1 },
  { z: 17, a: 37, charge: -1 },
  { z: 8, a: 16, charge: -2 },
  { z: 9, a: 19, charge: -1 },
  { z: 16, a: 32, charge: -2 },
  { z: 19, a: 39, charge: 1 },
  { z: 20, a: 40, charge: 2 },
  { z: 6, a: 12, charge: 0 },
  { z: 6, a: 14, charge: 0 },
  { z: 7, a: 14, charge: 0 },
  { z: 10, a: 20, charge: 0 },
  { z: 15, a: 31, charge: 0 },
]

export function generateQuestionByCategory(category: QuizCategory, rng = Math.random): QuizQuestion {
  const uid = `${category}-${Math.floor(rng() * 1e9)}`

  switch (category) {
    case 'symbol-to-particles': {
      const item = pick(SYMBOL_POOL, rng)
      const el = getElementByZ(item.z)
      const p = calculateParticles(item.z, item.a, item.charge)
      const correct = `質子 ${p.protons}、中子 ${p.neutrons}、電子 ${p.electrons}`
      const wrongE = Math.max(0, p.protons + item.charge)
      const distractors = [
        `質子 ${p.protons}、中子 ${p.massNumber}、電子 ${p.electrons}`,
        `質子 ${p.protons}、中子 ${p.neutrons}、電子 ${wrongE === p.electrons ? p.electrons + 1 : wrongE}`,
        `質子 ${p.neutrons}、中子 ${p.protons}、電子 ${p.electrons}`,
        `質子 ${p.protons}、中子 ${Math.max(0, p.neutrons - 1)}、電子 ${p.protons}`,
        `質子 ${p.protons + 1}、中子 ${p.neutrons}、電子 ${p.electrons}`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `請問此粒子符號（${el.nameZh}）所含的質子數、中子數與電子數分別為何？`,
        symbolVisual: { a: item.a, z: item.z, symbol: el.symbol, charge: item.charge },
        visualKind: 'atom',
        visualParams: { z: item.z, a: item.a, charge: item.charge },
        options,
        correctIndex,
        hintZh: '左下角＝原子序＝質子數；中子數＝左上角質量數－左下角原子序；電子數＝質子數－帶正負號的電荷數。',
        stepsZh: [
          `質子數 ＝ 原子序 Z ＝ ${p.protons}`,
          `中子數 ＝ 質量數 A － 原子序 Z ＝ ${p.massNumber} － ${p.protons} ＝ ${p.neutrons}`,
          `電子數 ＝ 質子數 － 電荷數 ＝ ${p.protons} － (${item.charge}) ＝ ${p.electrons}`,
        ],
        isSelfAuthored: true,
      }
    }

    case 'particles-to-symbol': {
      const item = pick(SYMBOL_POOL, rng)
      const el = getElementByZ(item.z)
      const p = calculateParticles(item.z, item.a, item.charge)
      const sup = formatChargeSuperscript(item.charge)
      const correct = `質量數 ${p.massNumber}、原子序 ${p.protons}、符號 ${el.symbol}${sup}`
      const wrongCharge = item.charge === 0 ? 1 : -item.charge
      const altEl = getElementByZ(Math.min(20, Math.max(1, item.z + (item.z < 20 ? 1 : -1))))
      const distractors = [
        `質量數 ${p.neutrons}、原子序 ${p.protons}、符號 ${el.symbol}${sup}`,
        `質量數 ${p.massNumber}、原子序 ${p.protons}、符號 ${el.symbol}${formatChargeSuperscript(wrongCharge)}`,
        `質量數 ${p.massNumber}、原子序 ${p.electrons}、符號 ${altEl.symbol}${sup}`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `某微粒含有質子 ${p.protons} 個、中子 ${p.neutrons} 個、電子 ${p.electrons} 個，請問其正確的原子（離子）符號標示應為何？`,
        visualKind: 'atom',
        visualParams: { z: item.z, a: item.a, charge: item.charge },
        options,
        correctIndex,
        hintZh: '元素種類由質子數決定；質量數＝質子數＋中子數；淨電荷＝質子數－電子數。',
        stepsZh: [
          `質子數＝${p.protons} → 原子序為 ${p.protons}，對應元素為 ${el.nameZh}（${el.symbol}）`,
          `質量數 A ＝ 質子數 ＋ 中子數 ＝ ${p.protons} ＋ ${p.neutrons} ＝ ${p.massNumber}`,
          `淨電荷 ＝ 質子數 － 電子數 ＝ ${p.protons} － ${p.electrons} ＝ ${item.charge >= 0 ? `+${item.charge}` : item.charge}`,
        ],
        isSelfAuthored: true,
      }
    }

    case 'z-to-element': {
      const pool = ELEMENTS.filter((e) => e.isJuniorHighKey)
      const target = pick(pool, rng)
      const distractors = shuffle(pool.filter((e) => e.z !== target.z), rng)
        .slice(0, 3)
        .map((e) => `${e.nameZh}（${e.symbol}）`)
      const correct = `${target.nameZh}（${target.symbol}）`
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `已知某電中性原子的原子核內含有 ${target.z} 個質子，請問它是哪一種元素？`,
        visualKind: 'periodic',
        visualParams: { z: target.z },
        options,
        correctIndex,
        hintZh: '原子序等於原子核內的質子數，週期表是依原子序由小到大排列。',
        stepsZh: [
          `元素種類由質子數唯一決定，質子數＝原子序＝${target.z}。`,
          `查閱週期表第 ${target.z} 號元素為 ${target.nameZh}（${target.symbol}），位於第 ${target.period} 週期、第 ${target.group ?? 'f 區'} 族。`,
        ],
        isSelfAuthored: true,
      }
    }

    case 'period-group': {
      const pool = ELEMENTS.filter((e) => e.z <= 20 && e.group !== null)
      const target = pick(pool, rng)
      const correct = `第 ${target.period} 週期、第 ${target.group} 族`
      const g = target.group ?? 1
      const distractors = [
        `第 ${g} 週期、第 ${target.period} 族`,
        `第 ${target.period === 4 ? 3 : target.period + 1} 週期、第 ${g} 族`,
        `第 ${target.period} 週期、第 ${g === 18 ? 17 : g + 1} 族`,
        `第 ${target.period === 1 ? 2 : target.period - 1} 週期、第 ${g} 族`,
        `第 ${target.period === 1 ? 3 : 1} 週期、第 ${g === 1 ? 2 : 1} 族`,
        `第 ${target.period} 週期、第 ${g === 1 ? 18 : g - 1} 族`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `請問元素 ${target.nameZh}（${target.symbol}，原子序 ${target.z}）在標準 18 族週期表中位於哪一個週期與族？`,
        visualKind: 'periodic',
        visualParams: { z: target.z },
        options,
        correctIndex,
        hintZh: '週期表的「橫列」稱為週期，「直欄」稱為族。',
        stepsZh: [
          `在週期表中找到原子序 ${target.z} 的 ${target.nameZh}（${target.symbol}）。`,
          `橫列為第 ${target.period} 週期，直欄為第 ${target.group} 族。`,
        ],
        isSelfAuthored: true,
      }
    }

    case 'isotopes': {
      const pairs: Array<{ a: string; b: string; z: number; reason: string }> = [
        { a: '¹²₆C（6質子、6中子）', b: '¹⁴₆C（6質子、8中子）', z: 6, reason: '兩者質子數都是 6（同為碳元素），僅中子數不同（6 vs 8）。' },
        { a: '¹₁H（1質子、0中子）', b: '²₁H（1質子、1中子）', z: 1, reason: '兩者質子數都是 1（同為氫元素），僅中子數不同（0 vs 1）。' },
        { a: '¹⁶₈O（8質子、8中子）', b: '¹⁸₈O（8質子、10中子）', z: 8, reason: '兩者質子數都是 8（同為氧元素），僅中子數不同（8 vs 10）。' },
        { a: '³⁵₁₇Cl（17質子、18中子）', b: '³⁷₁₇Cl（17質子、20中子）', z: 17, reason: '兩者質子數都是 17（同為氯元素），僅中子數不同（18 vs 20）。' },
      ]
      const chosen = pick(pairs, rng)
      const correct = `${chosen.a} 與 ${chosen.b}`
      const distractors = [
        '¹⁴₆C（6質子、8中子） 與 ¹⁴₇N（7質子、7中子）',
        '¹⁶₈O（8質子、8中子） 與 ¹⁶₇N（7質子、9中子）',
        '²³₁₁Na（11質子、12中子） 與 ²⁴₁₂Mg（12質子、12中子）',
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      const sampleIso = ALL_ISOTOPES.find((i) => i.z === chosen.z)
      return {
        id: uid,
        category,
        promptZh: '下列哪一組原子互為「同位素」？',
        visualKind: 'atom',
        visualParams: { z: chosen.z, a: sampleIso?.massNumber ?? 12, charge: 0 },
        options,
        correctIndex,
        hintZh: '同位素的定義：質子數相同（同一種元素），但中子數不同（質量數不同）。',
        stepsZh: [
          '同位素必須滿足「質子數相同、中子數不同」。',
          chosen.reason,
          '注意：質量數相同但質子數不同（如 ¹⁴C 與 ¹⁴N）屬於不同元素，不是同位素。',
        ],
        isSelfAuthored: true,
      }
    }

    case 'ion-charge': {
      const ion = pick(COMMON_IONS, rng)
      const isNeutralQuestion = rng() < 0.25
      if (isNeutralQuestion) {
        const el = getElementByZ(ion.z)
        const correct = '電中性（淨電荷為 0）'
        const { options, correctIndex } = makeOptions(
          correct,
          [`帶正電（+${Math.abs(ion.charge)}）`, `帶負電（−${Math.abs(ion.charge)}）`, '完全不含任何電荷'],
          rng,
        )
        return {
          id: uid,
          category,
          promptZh: `某 ${el.nameZh} 原子含有 ${el.z} 個質子與 ${el.z} 個電子，請問其帶電狀態為何？`,
          visualKind: 'atom',
          visualParams: { z: el.z, a: el.representativeMassNumber, charge: 0 },
          options,
          correctIndex,
          hintZh: '當正電荷總量（質子數）等於負電荷總量（電子數），淨電荷為 0，呈電中性。',
          stepsZh: [
            `正電荷 ＝ +${el.z}，負電荷 ＝ −${el.z}。`,
            `淨電荷 ＝ (+${el.z}) ＋ (−${el.z}) ＝ 0，呈電中性。`,
            '重要觀念：電中性不代表「沒有電荷」，而是正、負電荷總量相等。',
          ],
          isSelfAuthored: true,
        }
      }

      const kind = ion.charge > 0 ? '正離子（帶正電）' : '負離子（帶負電）'
      const correct = `${kind}，記作 ${ion.formula}`
      const opposite = ion.charge > 0 ? '負離子（帶負電）' : '正離子（帶正電）'
      const distractors = [
        `${opposite}，記作 ${ion.symbol}${formatChargeSuperscript(-ion.charge)}`,
        `電中性原子，記作 ${ion.symbol}`,
        `${kind}，因為獲得了 ${Math.abs(ion.charge)} 個質子`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `某 ${getElementByZ(ion.z).nameZh} 微粒含有 ${ion.z} 個質子與 ${ion.electronCount} 個電子，請問此微粒屬於何種離子？`,
        visualKind: 'atom',
        visualParams: { z: ion.z, a: ion.massNumber, charge: ion.charge },
        options,
        correctIndex,
        hintZh: '比較質子數與電子數：質子數 > 電子數為正離子；電子數 > 質子數為負離子。',
        stepsZh: [
          `淨電荷 ＝ 質子數 － 電子數 ＝ ${ion.z} － ${ion.electronCount} ＝ ${ion.charge > 0 ? `+${ion.charge}` : ion.charge}`,
          ion.descriptionZh,
        ],
        isSelfAuthored: true,
      }
    }

    case 'electron-transfer': {
      const ion = pick(COMMON_IONS, rng)
      const el = getElementByZ(ion.z)
      const lost = ion.charge > 0
      const count = Math.abs(ion.charge)
      const correct = lost ? `失去 ${count} 個電子` : `得到 ${count} 個電子`
      const distractors = [
        lost ? `得到 ${count} 個電子` : `失去 ${count} 個電子`,
        lost ? `得到 ${count} 個質子` : `失去 ${count} 個質子`,
        `失去 ${count} 個中子`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `電中性的 ${el.nameZh} 原子（${el.symbol}）要變成 ${ion.formula} 離子時，發生了什麼粒子變化？`,
        visualKind: 'atom',
        visualParams: { z: ion.z, a: ion.massNumber, charge: ion.charge },
        options,
        correctIndex,
        hintZh: '一般化學與靜電變化中，原子核內的質子與中子不會轉移，只有電子發生得失。',
        stepsZh: [
          `原子序 ${ion.z} 的質子數固定不變（${ion.z} 個）。`,
          lost
            ? `帶正電（+${count}）代表負電荷變少 → 失去 ${count} 個電子，電子數由 ${ion.z} 變為 ${ion.electronCount}。`
            : `帶負電（−${count}）代表負電荷變多 → 得到 ${count} 個電子，電子數由 ${ion.z} 變為 ${ion.electronCount}。`,
        ],
        isSelfAuthored: true,
      }
    }

    case 'friction': {
      const pair = pick(FRICTION_PAIRS, rng)
      const leftPos = pair.electronFlow === 'left-to-right'
      const correct = leftPos
        ? `${pair.leftObject.nameZh}帶正電、${pair.rightObject.nameZh}帶負電（電子由${pair.leftObject.nameZh}移向${pair.rightObject.nameZh}）`
        : `${pair.leftObject.nameZh}帶負電、${pair.rightObject.nameZh}帶正電（電子由${pair.rightObject.nameZh}移向${pair.leftObject.nameZh}）`
      const distractors = [
        leftPos
          ? `${pair.leftObject.nameZh}帶負電、${pair.rightObject.nameZh}帶正電（電子由${pair.rightObject.nameZh}移向${pair.leftObject.nameZh}）`
          : `${pair.leftObject.nameZh}帶正電、${pair.rightObject.nameZh}帶負電（電子由${pair.leftObject.nameZh}移向${pair.rightObject.nameZh}）`,
        `${pair.leftObject.nameZh}與${pair.rightObject.nameZh}皆帶正電（因為摩擦產生新電荷）`,
        `質子由${pair.leftObject.nameZh}轉移至${pair.rightObject.nameZh}，兩者帶異性電`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `在典型國中實驗情境下，將原本電中性的「${pair.leftObject.nameZh}」與「${pair.rightObject.nameZh}」互相摩擦後，帶電狀態與微觀機制為何？`,
        visualKind: 'friction',
        visualParams: { pairId: pair.id },
        options,
        correctIndex,
        hintZh: '摩擦起電是電子轉移的結果，質子留在原子核內不會移動，且兩物體總淨電荷守恆為 0。',
        stepsZh: [
          '摩擦起電不會憑空產生或消滅電荷，而是電子由一個物體轉移到另一個物體。',
          pair.summaryZh,
        ],
        isSelfAuthored: true,
      }
    }

    case 'coulomb-force': {
      const scenario = pick(
        [
          {
            prompt: '甲球帶 +2 單位電荷、乙球帶 −4 單位電荷，兩球之間的作用力性質與大小關係為何？',
            correct: '互相吸引，且甲受乙的力與乙受甲的力大小相等、方向相反',
            distractors: [
              '互相排斥，且乙球電荷較多所以甲受到的力較大',
              '互相吸引，但乙球電荷量較大所以乙受到的力較小',
              '互相排斥，且兩力大小相等、方向相反',
            ],
            steps: [
              '甲帶正電、乙帶負電，屬於異種電荷 → 互相吸引。',
              '依牛頓第三運動定律與庫侖定律，兩帶電體互相施加的靜電力必大小相等、方向相反。',
            ],
            q1: 2,
            q2: -4,
          },
          {
            prompt: '兩點電荷均帶負電，若將兩者間的距離縮短為原來的一半（電荷量不變），它們之間的靜電力將如何變化？',
            correct: '互相排斥，且靜電力變為原來的 4 倍',
            distractors: [
              '互相排斥，且靜電力變為原來的 2 倍',
              '互相吸引，且靜電力變為原來的 4 倍',
              '互相排斥，且靜電力變為原來的 1/4 倍',
            ],
            steps: [
              '兩者皆帶負電（同種電荷）→ 互相排斥。',
              '庫侖靜電力與距離平方成反比（F ∝ 1/r²），距離減半為 1/2，力變為 1/(1/2)² ＝ 4 倍。',
            ],
            q1: -2,
            q2: -2,
          },
          {
            prompt: '若甲、乙兩正電荷距離不變，將甲的電荷量增為 3 倍，則兩者間靜電排斥力變為原來的幾倍？',
            correct: '3 倍',
            distractors: ['9 倍', '1/3 倍', '不變'],
            steps: [
              '依庫侖定律 F ∝ q₁q₂ / r²，靜電力與兩電荷量的乘積成正比。',
              'q₁ 變為 3 倍、q₂ 與距離 r 不變 → 靜電力變為原來的 3 倍。',
            ],
            q1: 3,
            q2: 2,
          },
        ],
        rng,
      )
      const { options, correctIndex } = makeOptions(scenario.correct, scenario.distractors, rng)
      return {
        id: uid,
        category,
        promptZh: scenario.prompt,
        visualKind: 'force',
        visualParams: { q1: scenario.q1, q2: scenario.q2 },
        options,
        correctIndex,
        hintZh: '同性相斥、異性相吸；靜電力與電荷乘積成正比、與距離平方成反比，且作用力與反作用力大小相等。',
        stepsZh: scenario.steps,
        isSelfAuthored: true,
      }
    }

    case 'induction': {
      const negRod = rng() < 0.5
      const rodText = negRod ? '帶負電的塑膠棒' : '帶正電的玻璃棒'
      const nearSign = negRod ? '帶正電' : '帶負電'
      const farSign = negRod ? '帶負電' : '帶正電'
      const eMove = negRod ? '被排斥移向遠端' : '被吸引移向近端'
      const correct = `近端${nearSign}、遠端${farSign}，整體仍呈電中性，且金屬球會受到吸引`
      const distractors = [
        `近端${farSign}、遠端${nearSign}，金屬球會被排斥`,
        `近端${nearSign}、遠端${farSign}，因為金屬球內的正離子移向近端`,
        `金屬球整體變成${negRod ? '帶正電' : '帶負電'}，不再是電中性`,
      ]
      const { options, correctIndex } = makeOptions(correct, distractors, rng)
      return {
        id: uid,
        category,
        promptZh: `將一根${rodText}靠近一顆初始電中性、絕緣支撐且未接地的金屬球（不接觸），請問金屬球上的電荷分布與受力情形為何？`,
        visualKind: 'induction',
        visualParams: { rodCharge: negRod ? -6 : 6 },
        options,
        correctIndex,
        hintZh: '金屬導體中只有自由電子能移動，原子核內正電荷位置固定；未接觸未接地時總電荷仍為 0。',
        stepsZh: [
          `${rodText}靠近時，金屬球內的自由電子${eMove}，而正離子晶格保持固定。`,
          `因此近端呈現${nearSign}、遠端呈現${farSign}，但電子總數未增減，金屬球整體仍呈電中性。`,
          '因近端異性電荷距離較近、吸引力大於遠端同性電荷的排斥力，故整體表現為靜電吸引。',
        ],
        isSelfAuthored: true,
      }
    }

    case 'comprehensive':
    default: {
      const scenarios: Array<{
        prompt: string
        correct: string
        distractors: string[]
        steps: string[]
        visualKind: QuizQuestion['visualKind']
        visualParams: Record<string, string | number>
      }> = [
        {
          prompt: '將帶負電的橡膠棒靠近絕緣金屬球（不接觸），先以手指輕觸金屬球遠端接地後移開手指，最後再移開橡膠棒。請問金屬球最終帶電狀態為何？',
          correct: '帶正電（電子經接地流向大地後，移除手與帶電棒使球缺電子）',
          distractors: [
            '帶負電（因為接觸了帶負電棒的感應區）',
            '維持電中性（因為橡膠棒從未接觸金屬球）',
            '近端帶正電、遠端帶負電且永久固定不動',
          ],
          steps: [
            '1. 負電棒靠近時，金屬球自由電子被排斥至遠端。',
            '2. 手指接地時，遠端多餘的電子經由人體導向大地。',
            '3. 先移開手指切斷接地路徑，再移開負電棒，剩餘正電荷均勻分布，金屬球帶正電。',
          ],
          visualKind: 'induction' as const,
          visualParams: { rodCharge: -6 },
        },
        {
          prompt: '某氯元素在自然界中主要有 ³⁵₁₇Cl（約 75.8%）與 ³⁷₁₇Cl（約 24.2%）兩種穩定同位素，下列敘述何者正確？',
          correct: '兩者質子數均為 17，但中子數分別為 18 與 20，故平均原子量約 35.45 不是整數',
          distractors: [
            '每個氯原子都含有 18.45 個中子',
            '³⁵Cl 與 ³⁷Cl 屬於不同種元素，分別位於不同族',
            '氯的平均原子量 35.45 四捨五入為 35，代表自然界所有氯原子的質量數都是 35',
          ],
          steps: [
            '³⁵₁₇Cl 含 17 質子、18 中子；³⁷₁₇Cl 含 17 質子、20 中子。',
            '兩者互為同位素，依自然界存在比例加權平均得平均原子量約 35.45。',
            '不可將平均原子量四捨五入當成所有原子的質量數。',
          ],
          visualKind: 'atom' as const,
          visualParams: { z: 17, a: 35, charge: 0 },
        },
      ]
      const chosen = pick(scenarios, rng)
      const { options, correctIndex } = makeOptions(chosen.correct, chosen.distractors, rng)
      return {
        id: uid,
        category: 'comprehensive',
        promptZh: chosen.prompt,
        visualKind: chosen.visualKind,
        visualParams: chosen.visualParams,
        options,
        correctIndex,
        hintZh: '結合微觀粒子（電子移動、質子固定、同位素與平均原子量）進行逐步推理。',
        stepsZh: chosen.steps,
        isSelfAuthored: true,
      }
    }
  }
}

export const ALL_QUIZ_CATEGORIES: QuizCategory[] = [
  'symbol-to-particles',
  'particles-to-symbol',
  'z-to-element',
  'period-group',
  'isotopes',
  'ion-charge',
  'electron-transfer',
  'friction',
  'coulomb-force',
  'induction',
  'comprehensive',
]

export function generateNextQuestion(
  recentPrompts: string[],
  selectedCategory: QuizCategory | 'all' = 'all',
  rng = Math.random,
): QuizQuestion {
  const recentSet = new Set(recentPrompts.slice(-10))
  for (let attempt = 0; attempt < 25; attempt++) {
    const cat = selectedCategory === 'all' ? pick(ALL_QUIZ_CATEGORIES, rng) : selectedCategory
    const q = generateQuestionByCategory(cat, rng)
    if (!recentSet.has(q.promptZh)) return q
  }
  const fallbackCat = selectedCategory === 'all' ? pick(ALL_QUIZ_CATEGORIES, rng) : selectedCategory
  return generateQuestionByCategory(fallbackCat, rng)
}
