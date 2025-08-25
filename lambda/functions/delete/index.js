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
    'Access-Control-Allow-Methods': 'DELETE,OPTIONS'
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
    if (event.httpMethod !== 'DELETE') {
      return {
        statusCode: 405,
        headers,
        body: JSON.stringify({
          error: 'Method Not Allowed',
          message: 'Only DELETE method is allowed'
        })
      };
    }

    // Extract path parameters
    const userId = event.pathParameters?.userId || 'default-user';
    const todoId = event.pathParameters?.todoId;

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

    console.log(`Deleting todo: userId=${userId}, todoId=${todoId}`);

    // Build DynamoDB delete parameters with condition to ensure item exists
    const params = {
      TableName: TABLE_NAME,
      Key: {
        user_id: userId,
        todo_id: todoId
      },
      ConditionExpression: 'attribute_exists(todo_id)',
      ReturnValues: 'ALL_OLD'
    };

    console.log('DynamoDB delete params:', JSON.stringify(params, null, 2));
    const result = await dynamodb.delete(params).promise();

    // If we get here, the item was successfully deleted
    console.log('Successfully deleted todo:', JSON.stringify(result.Attributes, null, 2));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        message: 'Todo deleted successfully',
        todoId: todoId,
        userId: userId
      })
    };

  } catch (error) {
    console.error('Error deleting todo:', error);

    // Handle DynamoDB conditional check failure
    if (error.code === 'ConditionalCheckFailedException') {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({
          error: 'Not Found',
          message: 'Todo not found',
          details: `No todo found with ID: ${event.pathParameters?.todoId} for user: ${event.pathParameters?.userId || 'default-user'}`
        })
      };
    }

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: 'Failed to delete todo',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      })
    };
  }
};