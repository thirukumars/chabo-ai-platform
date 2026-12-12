const crypto = require('crypto');
const fs = require('fs');
const { PDFLoader } = require('@langchain/community/document_loaders/fs/pdf');
const { RecursiveCharacterTextSplitter } = require('@langchain/textsplitters');
const { putChunks, getChunkCount, putFileMeta } = require('../db/dynamodb');
const { openai, ai, ACTIVE_PROVIDER } = require('../config/ai');

exports.processAndStoreDocument = async (tenantId, tenantName, filePath, originalFilename) => {
  // 1. Extract text using Langchain's PDF Loader
  const loader = new PDFLoader(filePath);
  const docs = await loader.load();
  const text = docs.map(doc => doc.pageContent).join('\n\n');

  // 2. Intelligent Chunking using LangChain
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  const splitDocs = await textSplitter.createDocuments([text]);
  const chunkTexts = splitDocs.map(d => d.pageContent).filter(c => c.trim().length > 20);

  // 3. Generate Embeddings & Store
  const uploadId = crypto.randomUUID();
  const chunkItems = [];
  
  // Process embeddings in batches to avoid API limits
  const BATCH_SIZE = 25;
  for (let i = 0; i < chunkTexts.length; i += BATCH_SIZE) {
    const batchTexts = chunkTexts.slice(i, i + BATCH_SIZE);
    let batchEmbeddings = [];

    if (ACTIVE_PROVIDER === 'gemini') {
      const response = await ai.models.embedContent({
        model: 'gemini-embedding-001',
        contents: batchTexts,
      });
      batchEmbeddings = response.embeddings.map(e => e.values);
    } else {
      const response = await openai.embeddings.create({
        model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
        input: batchTexts,
      });
      batchEmbeddings = response.data.map(d => d.embedding);
    }
    
    for (let j = 0; j < batchTexts.length; j++) {
      chunkItems.push({
        chunkId: crypto.randomUUID(),
        content: batchTexts[j],
        vector: batchEmbeddings[j],
      });
    }
  }

  await putChunks({ tenantId, chunks: chunkItems, uploadId });

  // Save robust file metadata for dashboard preview
  await putFileMeta({ tenantId, uploadId, filename: originalFilename, chunkCount: chunkItems.length });

  // 4. Get total document count for this tenant
  const totalCount = await getChunkCount({ tenantId });

  // Cleanup temp file
  fs.unlinkSync(filePath);

  return { chunkTextsLength: chunkTexts.length, totalCount, uploadId };
};

