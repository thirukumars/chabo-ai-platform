const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  ScanCommand
} = require('@aws-sdk/lib-dynamodb');

// ─── Client Setup ──────────────────────────────────────────────
const TABLE_NAME = process.env.DYNAMODB_SESSIONS_TABLE || 'chabo-sessions';

const clientConfig = {
  region: process.env.AWS_REGION || 'ap-south-1',
};

if (process.env.DYNAMODB_ENDPOINT) {
  clientConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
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
 * Fetch the last N messages for a given session.
 */
async function getSessionHistory(sessionId, limit = 10) {
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'sessionId = :sid',
      ExpressionAttributeValues: {
        ':sid': sessionId,
      },
      ScanIndexForward: false, // get newest first
      Limit: limit,
    })
  );

  // Return chronologically (oldest first) so the AI reads it naturally
  const items = result.Items || [];
  return items.reverse();
}

/**
 * Save a new chat interaction (user message + assistant reply).
 */
async function appendSessionHistory(sessionId, role, content, tenantId = 'default') {
  const timestamp = Date.now().toString(); // Use timestamp as sort key for easy chronological ordering
  
  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        sessionId,
        timestamp,
        role,
        content,
        tenantId,
      },
    })
  );
}

/**
 * Get all raw session logs for a specific tenant (cross-session).
 */
async function getTenantSessions(tenantId) {
  const result = await docClient.send(
    new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: 'tenantId = :tid',
      ExpressionAttributeValues: {
        ':tid': tenantId,
      },
    })
  );
  
  // Sort descending by timestamp
  const items = result.Items || [];
  return items.sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
}

module.exports = {
  getSessionHistory,
  appendSessionHistory,
  getTenantSessions,
};
