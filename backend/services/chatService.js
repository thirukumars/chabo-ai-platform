const crypto = require('crypto');
const { searchChunks } = require('../db/dynamodb');
const { getSessionHistory, appendSessionHistory } = require('../db/sessions');
const { openai, ai, ACTIVE_PROVIDER } = require('../config/ai');

exports.processChatMessage = async (tenantId, tenantConfig, message, sessionId) => {
  // RAG: 1. Generate embedding for user's question
  let queryVector;
  if (ACTIVE_PROVIDER === 'gemini') {
    const response = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: [message],
    });
    queryVector = response.embeddings[0].values;
  } else {
    const response = await openai.embeddings.create({
      model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
      input: message,
    });
    queryVector = response.data[0].embedding;
  }

  // RAG: 2. Semantic Vector Search via Cosine Similarity in DynamoDB
  const contextDocs = await searchChunks({ tenantId, queryVector, limit: 3 });

  const contextBlock = contextDocs.length > 0
    ? `Use this business context to answer the user's question:\n` + contextDocs.map(d => d.content).join('\n---\n')
    : `No specific business context provided. Answer generally.`;

  // Build system prompt: tenant custom prompt + RAG context
  const tenantPrompt = tenantConfig.systemPrompt || '';
  const defaultPrompt = `You are a helpful AI assistant for a business.
Always prioritize information provided in the context below over your general knowledge.
Keep your answers concise, persuasive, and designed to help customers convert/book.`;

  const systemPrompt = `${tenantPrompt || defaultPrompt}\n\n[BUSINESS CONTEXT]\n${contextBlock}\n`;

  // 3. Fetch Conversation History
  const history = await getSessionHistory(sessionId, 6); // Fetch last 6 messages
  
  // Convert history to OpenAI message format
  const historyMessages = history.map(h => ({
    role: h.role, // 'user' or 'assistant'
    content: h.content
  }));

  let reply = '';
  
  if (ACTIVE_PROVIDER === 'gemini') {
    const systemInstruction = {
      role: 'system',
      parts: [{ text: systemPrompt }]
    };
    
    const geminiMessages = historyMessages.map(h => ({
      role: h.role === 'assistant' ? 'model' : h.role,
      parts: [{ text: h.content }]
    }));
    
    geminiMessages.push({ role: 'user', parts: [{ text: message }] });

    const geminiModel = (process.env.LLM_MODEL && process.env.LLM_MODEL.includes('gemini')) 
      ? process.env.LLM_MODEL 
      : 'gemini-2.5-flash';

    const response = await ai.models.generateContent({
      model: geminiModel,
      contents: geminiMessages,
      config: { systemInstruction }
    });
    
    reply = response.text;
  } else {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...historyMessages,
      { role: 'user', content: message }
    ];

    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL || 'gpt-4o-mini',
      messages: messages,
    });

    reply = completion.choices[0].message.content;
  }

  // 4. Save to Conversation History (Async fires in background)
  Promise.all([
    appendSessionHistory(sessionId, 'user', message, tenantId),
    appendSessionHistory(sessionId, 'assistant', reply, tenantId)
  ]).catch(err => console.error("Failed to save session history:", err));

  return reply;
};
