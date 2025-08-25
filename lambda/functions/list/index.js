const AWS = require('aws-sdk');

const dynamodb = new AWS.DynamoDB.DocumentClient({
  region: process.env.REGION || 'ap-northeast-1'
});

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'todo-api-dev-todos';

exports.handler = async (event) => {
  console.log('Event received:', JSON.stringify(event, null, 2));

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
    'Access-Control-Allow-Methods': 'GET,OPTIONS'
  };

  try {
    // Handle CORS preflight
    if (event.httpMethod === 'OPTIONS') {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ message: 'CORS preflight successful' })
      };
    }

    // Validate HTTP method
    if (event.httpMethod !== 'GET') {
      return {
        statusCode: 405,
        headers,
        body: JSON.stringify({
          error: 'Method Not Allowed',
          message: 'Only GET method is allowed'
        })
      };
    }

    // Extract path parameters
    const userId = event.pathParameters?.userId || 'default-user';

    // Extract query parameters for filtering
    const queryParams = event.queryStringParameters || {};
    const statusFilter = queryParams.status;
    const priorityFilter = queryParams.priority;
    const limit = parseInt(queryParams.limit) || 50;
    const lastEvaluatedKey = queryParams.lastEvaluatedKey;

    console.log(`Listing todos for userId=${userId}, status=${statusFilter}, priority=${priorityFilter}`);

    // Build query parameters
    const params = {
      TableName: TABLE_NAME,
      KeyConditionExpression: 'user_id = :userId',
      ExpressionAttributeValues: {
        ':userId': userId
      },
      Limit: Math.min(limit, 100), // Max 100 items per request
      ScanIndexForward: false // Sort by sort key descending (newest first)
    };

    // Add filters if specified
    let filterExpression = [];
    if (statusFilter) {
      filterExpression.push('#status = :status');
      params.ExpressionAttributeNames = {
        ...(params.ExpressionAttributeNames || {}),
        '#status': 'status'
      };
      params.ExpressionAttributeValues[':status'] = statusFilter;
    }

    if (priorityFilter) {
      filterExpression.push('priority = :priority');
      params.ExpressionAttributeValues[':priority'] = priorityFilter;
    }

    if (filterExpression.length > 0) {
      params.FilterExpression = filterExpression.join(' AND ');
    }

    // Add pagination support
    if (lastEvaluatedKey) {
      try {
        params.ExclusiveStartKey = JSON.parse(Buffer.from(lastEvaluatedKey, 'base64').toString());
      } catch (parseError) {
        console.warn('Invalid lastEvaluatedKey:', parseError.message);
      }
    }

    console.log('DynamoDB query params:', JSON.stringify(params, null, 2));
    const result = await dynamodb.query(params).promise();

    // Format todos according to OpenAPI spec
    const todos = (result.Items || []).map(item => ({
      todoId: item.todo_id,
      userId: item.user_id,
      title: item.title,
      description: item.description || '',
      status: item.status,
      priority: item.priority || 'medium',
      dueDate: item.due_date || null,
      createdAt: item.created_at,
      updatedAt: item.updated_at
    }));

    // Prepare response
    const response = {
      todos,
      count: todos.length,
      totalCount: result.Count,
      scannedCount: result.ScannedCount
    };

    // Add pagination info if there are more items
    if (result.LastEvaluatedKey) {
      response.nextToken = Buffer.from(JSON.stringify(result.LastEvaluatedKey)).toString('base64');
    }

    console.log(`Successfully retrieved ${todos.length} todos`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(response)
    };

  } catch (error) {
    console.error('Error listing todos:', error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: 'Failed to list todos',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      })
    };
  }
};