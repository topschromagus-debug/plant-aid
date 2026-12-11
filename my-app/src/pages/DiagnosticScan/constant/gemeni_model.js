// Gemini models to try, in order. "gemini-3-flash" does not exist
// (the real name is "gemini-3-flash-preview"), which caused 404 errors.
// The list lives in src/service/geminiModels.js; if none of these work
// for your key, the app asks Google which models the key can use.
import { DEFAULT_GEMINI_MODELS } from '../../../service/geminiModels';

export const GEMINI_MODELS = DEFAULT_GEMINI_MODELS;
