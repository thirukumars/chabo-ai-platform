/**
 * DynamoDB Client & Document Operations
 * Replaces the in-memory array with persistent DynamoDB storage.
 *
 * Table: chabo-documents
 *   PK  = tenantId   (String)  — future multi-tenant support, defaults to "default"
 *   SK  = chunkId    (String)  — UUID per chunk
 *   GSI = none for now (keyword search done application-side for MVP)
 *
 * Each item stores:
 *   content   (String)  — the text chunk
 *   uploadId  (String)  — groups chunks from the same upload
 *   createdAt (String)  — ISO timestamp
 */

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
  DeleteCommand,
  QueryCommand,
  BatchWriteCommand,
} = require('@aws-sdk/lib-dynamodb');

// ─── Client Setup ──────────────────────────────────────────────
const TABLE_NAME = process.env.DYNAMODB_TABLE || 'chabo-documents';

const clientConfig = {
  region: process.env.AWS_REGION || 'ap-south-1',
};

// Allow local DynamoDB for development (e.g. docker run -p 8000:8000 amazon/dynamodb-local)
if (process.env.DYNAMODB_ENDPOINT) {
  clientConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
  // Local DynamoDB requires dummy credentials
  clientConfig.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'local',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'local',
  };
}

const ddbClient = new DynamoDBClient(clientConfig);
const docClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: { removeUndefinedValues: true },
});

// ─── Operations ────────────────────────────────────────────────

/**
 * Store a single document chunk.
 */
async function putChunk({ tenantId = 'default', chunkId, content, uploadId }) {
  const item = {
    tenantId,
    chunkId,
    content,
    uploadId,
    createdAt: new Date().toISOString(),
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
    })
  );

  return item;
}

/**
 * Store multiple chunks in a single batch (max 25 items per batch).
 */
async function putChunks({ tenantId = 'default', chunks, uploadId }) {
  // DynamoDB BatchWrite supports max 25 items per call
  const BATCH_SIZE = 25;
  const results = [];

  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);

    const putRequests = batch.map((chunk) => ({
      PutRequest: {
        Item: {
          tenantId,
          chunkId: chunk.chunkId,
          content: chunk.content,
          vector: chunk.vector, // Added vector embeddings support
          uploadId,
          createdAt: new Date().toISOString(),
        },
      },
    }));

    await docClient.send(
      new BatchWriteCommand({
        RequestItems: {
          [TABLE_NAME]: putRequests,
        },
      })
    );

    results.push(...batch);
  }

  return results;
}

/**
 * Semantic Vector Search (Cosine Similarity)
 * Pulls all tenant document chunks, calculates cosine distance locally.
 */
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function searchChunks({ tenantId = 'default', queryVector = [], limit = 3 }) {
  // 1. Fetch ALL chunks for this specific tenant from DynamoDB
  // Note: For large scale enterprise apps, we would migrate to OpenSearch or Postgres+pgvector.
  // This approach is perfect and incredibly cheap for up to thousands of docs per tenant.
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'tenantId = :tid',
      ExpressionAttributeValues: {
        ':tid': tenantId,
      },
    })
  );

  let allChunks = result.Items || [];

  // Filter out any older chunks missing vector data
  allChunks = allChunks.filter(c => c.vector && Array.isArray(c.vector));

  if (allChunks.length === 0 || queryVector.length === 0) {
    return [];
  }

  // 2. Perform Cosine Similarity scoring
  for (let doc of allChunks) {
    doc.score = cosineSimilarity(queryVector, doc.vector);
  }

  // 3. Sort by highest score (most semantically relevant)
  allChunks.sort((a, b) => b.score - a.score);

  // Return top N results, isolating just what the LLM needs
  return allChunks.slice(0, limit);
}

/**
 * Get the total count of documents for a tenant.
 */
async function getChunkCount({ tenantId = 'default' }) {
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'tenantId = :tid',
      ExpressionAttributeValues: {
        ':tid': tenantId,
      },
      Select: 'COUNT',
    })
  );

  return result.Count || 0;
}

/**
 * Delete all chunks for a specific uploadId within a tenant.
 */
async function deleteChunksByUpload({ tenantId = 'default', uploadId }) {
  // First, find all chunks with this uploadId
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'tenantId = :tid',
      FilterExpression: 'uploadId = :uid',
      ExpressionAttributeValues: {
        ':tid': tenantId,
        ':uid': uploadId,
      },
    })
  );

  const items = result.Items || [];
  if (items.length === 0) return 0;

  // Batch delete
  const BATCH_SIZE = 25;
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    await docClient.send(
      new BatchWriteCommand({
        RequestItems: {
          [TABLE_NAME]: batch.map((item) => ({
            DeleteRequest: {
              Key: {
                tenantId: item.tenantId,
                chunkId: item.chunkId,
              },
            },
          })),
        },
      })
    );
  }

  return items.length;
}

/**
 * Store metadata about an uploaded file to track it in algorithms and UI
 */
async function putFileMeta({ tenantId = 'default', uploadId, filename, chunkCount }) {
  const item = {
    tenantId,
    chunkId: `META#${uploadId}`,
    uploadId,
    type: 'FILE_META',
    filename,
    chunkCount,
    createdAt: new Date().toISOString(),
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
    })
  );

  return item;
}

/**
 * List all file metadata records for a tenant
 */
async function listFileMeta({ tenantId = 'default' }) {
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'tenantId = :tid AND begins_with(chunkId, :pfx)',
      ExpressionAttributeValues: {
        ':tid': tenantId,
        ':pfx': 'META#',
      },
    })
  );
  return result.Items || [];
}

module.exports = {
  putChunk,
  putChunks,
  searchChunks,
  getChunkCount,
  deleteChunksByUpload,
  putFileMeta,
  listFileMeta,
  TABLE_NAME,
};
