/**
 * Centralized OpenRouter AI model configuration.
 * Models can be overridden via environment variables without modifying route handlers.
 */
export const AI_MODELS = {
  /** Primary AI Model — Medical Reasoning, Triage, Lab Interpretation & Vision */
  PRIMARY_MEDICAL:
    process.env.OPENROUTER_PRIMARY_MODEL || 'nvidia/nemotron-3.5-super-vl:free',
  /** Secondary AI Model — Fast & Lightweight Tasks (Translation, Drafts, Onboarding, Short Explanations) */
  SECONDARY_FAST:
    process.env.OPENROUTER_SECONDARY_MODEL || 'google/gemma-4-26b-a4b-it:free',
} as const
