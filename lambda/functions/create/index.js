const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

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
    'Access-Control-Allow-Methods': 'POST,OPTIONS'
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
    if (event.httpMethod !== 'POST') {
      return {
        statusCode: 405,
        headers,
        body: JSON.stringify({ 
          error: 'Method Not Allowed',
          message: 'Only POST method is allowed'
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

    // Extract userId from path parameters
    const userId = event.pathParameters?.userId || 'default-user';
    
    // Validate required fields
    if (!requestBody.title) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Title is required',
          details: 'The title field must be provided'
        })
      };
    }

    // Create todo item
    const todoId = uuidv4();
    const now = new Date().toISOString();
    
    const todoItem = {
      user_id: userId,
      todo_id: todoId,
      id: todoId, // Legacy compatibility
      title: requestBody.title,
      description: requestBody.description || '',
      status: requestBody.status || 'pending',
      priority: requestBody.priority || 'medium',
      due_date: requestBody.dueDate || null,
      created_at: now,
      updated_at: now
    };

    // Validate status and priority values
    const validStatuses = ['pending', 'in-progress', 'completed'];
    const validPriorities = ['low', 'medium', 'high'];
    
    if (!validStatuses.includes(todoItem.status)) {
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

    if (!validPriorities.includes(todoItem.priority)) {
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

    // Save to DynamoDB
    const params = {
      TableName: TABLE_NAME,
      Item: todoItem,
      ConditionExpression: 'attribute_not_exists(todo_id)'
    };

    console.log('DynamoDB put params:', JSON.stringify(params, null, 2));
    await dynamodb.put(params).promise();

    // Return created todo
    const response = {
      todoId: todoItem.todo_id,
      userId: todoItem.user_id,
      title: todoItem.title,
      description: todoItem.description,
      status: todoItem.status,
      priority: todoItem.priority,
      dueDate: todoItem.due_date,
      createdAt: todoItem.created_at,
      updatedAt: todoItem.updated_at
    };

    console.log('Successfully created todo:', JSON.stringify(response, null, 2));

    return {
      statusCode: 201,
      headers,
      body: JSON.stringify(response)
    };

  } catch (error) {
    console.error('Error creating todo:', error);

    // Handle DynamoDB conditional check failure
    if (error.code === 'ConditionalCheckFailedException') {
      return {
        statusCode: 409,
        headers,
        body: JSON.stringify({
          error: 'Conflict',
          message: 'Todo with this ID already exists'
        })
      };
    }

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: 'Failed to create todo',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      })
    };
  }
};