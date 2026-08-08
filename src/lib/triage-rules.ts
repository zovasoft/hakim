/**
 * Static map of medical specialties to their associated symptom tags.
 * Used by matchSpecialty to determine the best-fit specialty for a given
 * set of normalized symptom tags.
 */
export const TRIAGE_RULES: Record<string, string[]> = {
  cardiology: [
    'chest pain', 'palpitation', 'shortness of breath', 'hypertension',
    'irregular heartbeat', 'heart racing', 'chest tightness', 'fainting',
  ],
  neurology: [
    'headache', 'dizziness', 'numbness', 'seizure', 'migraine',
    'memory loss', 'confusion', 'vision changes', 'weakness', 'tremor',
  ],
  orthopedics: [
    'joint pain', 'back pain', 'fracture', 'swelling', 'knee pain',
    'shoulder pain', 'bone pain', 'muscle pain', 'stiffness', 'sprain',
  ],
  gastroenterology: [
    'abdominal pain', 'nausea', 'vomiting', 'diarrhea', 'constipation',
    'bloating', 'heartburn', 'acid reflux', 'stomach pain', 'indigestion',
  ],
  dermatology: [
    'rash', 'itching', 'skin lesion', 'acne', 'eczema',
    'psoriasis', 'hives', 'dry skin', 'skin discoloration', 'wound',
  ],
  pulmonology: [
    'cough', 'wheezing', 'breathing difficulty', 'asthma', 'chest congestion',
    'sputum', 'night sweats', 'sleep apnea', 'oxygen low',
  ],
  endocrinology: [
    'diabetes', 'thyroid', 'weight gain', 'weight loss', 'fatigue',
    'excessive thirst', 'frequent urination', 'hair loss', 'cold intolerance',
  ],
  urology: [
    'urinary pain', 'frequent urination', 'blood in urine', 'kidney pain',
    'bladder issues', 'urinary tract infection', 'incontinence', 'prostate',
  ],
  ophthalmology: [
    'eye pain', 'blurry vision', 'red eye', 'eye discharge', 'dry eyes',
    'vision loss', 'floaters', 'double vision', 'sensitivity to light',
  ],
  ent: [
    'ear pain', 'hearing loss', 'ringing in ears', 'sore throat', 'nasal congestion',
    'runny nose', 'sinusitis', 'tonsillitis', 'hoarseness', 'loss of smell',
  ],
  psychiatry: [
    'anxiety', 'depression', 'insomnia', 'panic attack', 'stress',
    'mood swings', 'hallucination', 'suicidal thoughts', 'obsessive thoughts',
  ],
  general: [
    'fever', 'chills', 'fatigue', 'malaise', 'loss of appetite',
    'weight change', 'general pain', 'flu', 'cold',
  ],
}

/**
 * Matches a list of normalized symptom tags to the most likely medical specialty.
 * Scores each specialty by counting how many provided tags appear in its tag list,
 * then returns the specialty with the highest score.
 * Falls back to "general" when no tags match any specialty.
 */
export function matchSpecialty(symptomTags: string[]): string {
  const scores: Record<string, number> = {}

  for (const tag of symptomTags) {
    const normalizedTag = tag.toLowerCase().trim()
    for (const [specialty, tags] of Object.entries(TRIAGE_RULES)) {
      if (tags.includes(normalizedTag)) {
        scores[specialty] = (scores[specialty] || 0) + 1
      }
    }
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1])
  return ranked[0]?.[0] ?? 'general'
}
