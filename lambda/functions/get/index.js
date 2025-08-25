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
    const todoId = event.pathParameters?.todoId || event.pathParameters?.id;

    if (!todoId) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Todo ID is required',
          details: 'Todo ID must be provided in path parameters'
        })
      };
    }

    console.log(`Fetching todo: userId=${userId}, todoId=${todoId}`);

    // Query DynamoDB
    const params = {
      TableName: TABLE_NAME,
      Key: {
        user_id: userId,
        todo_id: todoId
      }
    };

    console.log('DynamoDB get params:', JSON.stringify(params, null, 2));
    const result = await dynamodb.get(params).promise();

    if (!result.Item) {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({
          error: 'Not Found',
          message: 'Todo not found',
          details: `No todo found with ID: ${todoId} for user: ${userId}`
        })
      };
    }

    // Format response according to OpenAPI spec
    const response = {
      todoId: result.Item.todo_id,
      userId: result.Item.user_id,
      title: result.Item.title,
      description: result.Item.description || '',
      status: result.Item.status,
      priority: result.Item.priority || 'medium',
      dueDate: result.Item.due_date || null,
      createdAt: result.Item.created_at,
      updatedAt: result.Item.updated_at
    };

    console.log('Successfully retrieved todo:', JSON.stringify(response, null, 2));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(response)
    };

  } catch (error) {
    console.error('Error fetching todo:', error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: 'Failed to fetch todo',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      })
    };
  }
};