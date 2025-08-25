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
    'Access-Control-Allow-Methods': 'PUT,OPTIONS'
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
    if (event.httpMethod !== 'PUT') {
      return {
        statusCode: 405,
        headers,
        body: JSON.stringify({
          error: 'Method Not Allowed',
          message: 'Only PUT method is allowed'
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

    // Parse request body
    let requestBody;
    try {
      requestBody = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
    } catch (parseError) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Invalid JSON in request body',
          details: parseError.message
        })
      };
    }

    // Validate request body
    if (!requestBody || Object.keys(requestBody).length === 0) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Request body cannot be empty',
          details: 'At least one field must be provided for update'
        })
      };
    }

    // Validate field values if provided
    const validStatuses = ['pending', 'in-progress', 'completed'];
    const validPriorities = ['low', 'medium', 'high'];

    if (requestBody.status && !validStatuses.includes(requestBody.status)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Invalid status value',
          details: `Status must be one of: ${validStatuses.join(', ')}`
        })
      };
    }

    if (requestBody.priority && !validPriorities.includes(requestBody.priority)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Invalid priority value',
          details: `Priority must be one of: ${validPriorities.join(', ')}`
        })
      };
    }

    console.log(`Updating todo: userId=${userId}, todoId=${todoId}`);

    // Build update expression
    const updateExpression = [];
    const expressionAttributeNames = {};
    const expressionAttributeValues = {
      ':updatedAt': new Date().toISOString()
    };

    // Add fields to update
    if (requestBody.title !== undefined) {
      updateExpression.push('#title = :title');
      expressionAttributeNames['#title'] = 'title';
      expressionAttributeValues[':title'] = requestBody.title;
    }

    if (requestBody.description !== undefined) {
      updateExpression.push('description = :description');
      expressionAttributeValues[':description'] = requestBody.description;
    }

    if (requestBody.status !== undefined) {
      updateExpression.push('#status = :status');
      expressionAttributeNames['#status'] = 'status';
      expressionAttributeValues[':status'] = requestBody.status;
    }

    if (requestBody.priority !== undefined) {
      updateExpression.push('priority = :priority');
      expressionAttributeValues[':priority'] = requestBody.priority;
    }

    if (requestBody.dueDate !== undefined) {
      updateExpression.push('due_date = :dueDate');
      expressionAttributeValues[':dueDate'] = requestBody.dueDate;
    }

    // Always update the updated_at timestamp
    updateExpression.push('updated_at = :updatedAt');

    // Build DynamoDB update parameters
    const params = {
      TableName: TABLE_NAME,
      Key: {
        user_id: userId,
        todo_id: todoId
      },
      UpdateExpression: `SET ${updateExpression.join(', ')}`,
      ExpressionAttributeValues: expressionAttributeValues,
      ConditionExpression: 'attribute_exists(todo_id)',
      ReturnValues: 'ALL_NEW'
    };

    if (Object.keys(expressionAttributeNames).length > 0) {
      params.ExpressionAttributeNames = expressionAttributeNames;
    }

    console.log('DynamoDB update params:', JSON.stringify(params, null, 2));
    const result = await dynamodb.update(params).promise();

    // Format response according to OpenAPI spec
    const response = {
      todoId: result.Attributes.todo_id,
      userId: result.Attributes.user_id,
      title: result.Attributes.title,
      description: result.Attributes.description || '',
      status: result.Attributes.status,
      priority: result.Attributes.priority || 'medium',
      dueDate: result.Attributes.due_date || null,
      createdAt: result.Attributes.created_at,
      updatedAt: result.Attributes.updated_at
    };

    console.log('Successfully updated todo:', JSON.stringify(response, null, 2));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(response)
    };

  } catch (error) {
    console.error('Error updating todo:', error);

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
        message: 'Failed to update todo',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      })
    };
  }
};