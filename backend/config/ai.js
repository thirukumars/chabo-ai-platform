const { OpenAI } = require('openai');
const { GoogleGenAI } = require('@google/genai');

// OpenAI Setup
const openai = new OpenAI({
  baseURL: process.env.OPENAI_BASE_URL || 'http://localhost:11434/v1',
  apiKey: process.env.OPENAI_API_KEY || 'ollama-local',
});

// Google Gemini Setup
// Initialize only if the key exists, to gracefully fallback
const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

// Determine active provider based on ENV
const ACTIVE_PROVIDER = process.env.GEMINI_API_KEY ? 'gemini' : 'openai';

module.exports = {
  openai,
  ai,
  ACTIVE_PROVIDER
};
