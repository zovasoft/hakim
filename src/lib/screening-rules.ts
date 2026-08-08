/**
 * Screening questionnaire answers shape.
 * All fields are optional so partial answers can be scored gracefully.
 */
export interface ScreeningAnswers {
  age?: number
  /** true = has family history of chronic disease */
  familyHistory?: boolean
  /** 'sedentary' | 'light' | 'moderate' | 'active' */
  activityLevel?: string
  /** true = current smoker */
  smoking?: boolean
  /** true = regular alcohol consumption */
  alcohol?: boolean
  /** true = diagnosed with diabetes */
  diabetes?: boolean
  /** true = diagnosed with hypertension */
  hypertension?: boolean
  /** true = diagnosed with heart disease */
  heartDisease?: boolean
  /** true = high cholesterol */
  highCholesterol?: boolean
  /** true = overweight/obese (BMI ≥ 25) */
  overweight?: boolean
  /** true = chronic stress or anxiety */
  stress?: boolean
  /** true = poor sleep quality */
  poorSleep?: boolean
}

export interface ScreeningRuleResult {
  riskScore: number
  warnings: string[]
}

/**
 * Pure rule-based risk scoring.
 * Returns a score 0–100 and a list of actionable warning strings.
 *
 * Scoring weights:
 *  - Age ≥ 60: +20  |  Age 40-59: +10  |  Age 30-39: +5
 *  - Family history: +15
 *  - Smoking: +15
 *  - Diabetes: +15
 *  - Hypertension: +15
 *  - Heart disease: +20
 *  - High cholesterol: +10
 *  - Overweight: +10
 *  - Alcohol: +5
 *  - Sedentary lifestyle: +10
 *  - Stress / poor sleep: +5 each
 *
 * Score is clamped to [0, 100].
 */
export function calculateRiskScore(answers: ScreeningAnswers): ScreeningRuleResult {
  let score = 0
  const warnings: string[] = []

  // Age factor
  if (answers.age !== undefined && answers.age !== null) {
    if (answers.age >= 60) {
      score += 20
      warnings.push('سن بالای ۶۰ سال یک عامل خطر مهم برای بیماری‌های مزمن است.')
    } else if (answers.age >= 40) {
      score += 10
      warnings.push('در دهه چهارم زندگی، معاینات دوره‌ای منظم توصیه می‌شود.')
    } else if (answers.age >= 30) {
      score += 5
    }
  }

  // Family history
  if (answers.familyHistory) {
    score += 15
    warnings.push('سابقه خانوادگی بیماری مزمن احتمال ابتلا را افزایش می‌دهد. غربالگری منظم ضروری است.')
  }

  // Smoking
  if (answers.smoking) {
    score += 15
    warnings.push('سیگار کشیدن خطر بیماری‌های قلبی، ریوی و سرطان را به‌طور چشمگیری افزایش می‌دهد.')
  }

  // Alcohol
  if (answers.alcohol) {
    score += 5
    warnings.push('مصرف منظم الکل با افزایش خطر بیماری کبد و سایر اختلالات مرتبط است.')
  }

  // Chronic conditions
  if (answers.diabetes) {
    score += 15
    warnings.push('دیابت نیاز به کنترل منظم قند خون و مراقبت از اعضای حیاتی دارد.')
  }

  if (answers.hypertension) {
    score += 15
    warnings.push('فشار خون بالا باید با دارو و تغییر سبک زندگی تحت کنترل باشد.')
  }

  if (answers.heartDisease) {
    score += 20
    warnings.push('بیماری قلبی موجود یک عامل خطر بسیار جدی است؛ پیگیری منظم با متخصص قلب الزامی است.')
  }

  if (answers.highCholesterol) {
    score += 10
    warnings.push('کلسترول بالا خطر بیماری قلبی و سکته را افزایش می‌دهد؛ رژیم غذایی و دارو مهم هستند.')
  }

  // Weight
  if (answers.overweight) {
    score += 10
    warnings.push('اضافه وزن با دیابت، بیماری قلبی و مشکلات مفصلی مرتبط است.')
  }

  // Lifestyle
  if (answers.activityLevel === 'sedentary') {
    score += 10
    warnings.push('فعالیت بدنی کم خطر بسیاری از بیماری‌های مزمن را افزایش می‌دهد. حداقل ۳۰ دقیقه ورزش روزانه توصیه می‌شود.')
  }

  if (answers.stress) {
    score += 5
    warnings.push('استرس مزمن می‌تواند سیستم ایمنی را تضعیف کرده و خطر بیماری‌های قلبی را افزایش دهد.')
  }

  if (answers.poorSleep) {
    score += 5
    warnings.push('کیفیت پایین خواب با مشکلات متابولیک، خستگی مزمن و کاهش تمرکز مرتبط است.')
  }

  // Clamp to [0, 100]
  const riskScore = Math.min(100, Math.max(0, score))

  return { riskScore, warnings }
}
