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

    // Extract path parameters
    const userId = event.pathParameters?.userId || 'default-user';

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
    if (!requestBody || !Array.isArray(requestBody.operations)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'Operations array is required',
          details: 'Request body must contain an operations array'
        })
      };
    }

    const operations = requestBody.operations;
    const maxOperations = 25; // DynamoDB batch limit

    if (operations.length === 0) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: 'At least one operation is required'
        })
      };
    }

    if (operations.length > maxOperations) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: 'Bad Request',
          message: `Too many operations`,
          details: `Maximum ${maxOperations} operations allowed per batch request`
        })
      };
    }

    console.log(`Processing ${operations.length} batch operations for userId=${userId}`);

    const results = [];
    const validOperations = ['create', 'update', 'delete'];
    const validStatuses = ['pending', 'in-progress', 'completed'];
    const validPriorities = ['low', 'medium', 'high'];

    // Process each operation
    for (let i = 0; i < operations.length; i++) {
      const operation = operations[i];
      
      try {
        // Validate operation structure
        if (!operation.operation || !validOperations.includes(operation.operation)) {
          results.push({
            index: i,
            operation: operation.operation || 'unknown',
            success: false,
            error: 'Invalid operation type',
            details: `Operation must be one of: ${validOperations.join(', ')}`
          });
          continue;
        }

        const now = new Date().toISOString();
        let result;

        switch (operation.operation) {
          case 'create':
            // Validate create data
            if (!operation.data || !operation.data.title) {
              results.push({
                index: i,
                operation: 'create',
                success: false,
                error: 'Missing required field: title'
              });
              continue;
            }

            // Validate status and priority if provided
            if (operation.data.status && !validStatuses.includes(operation.data.status)) {
              results.push({
                index: i,
                operation: 'create',
                success: false,
                error: 'Invalid status value',
                details: `Status must be one of: ${validStatuses.join(', ')}`
              });
              continue;
            }

            if (operation.data.priority && !validPriorities.includes(operation.data.priority)) {
              results.push({
                index: i,
                operation: 'create',
                success: false,
                error: 'Invalid priority value',
                details: `Priority must be one of: ${validPriorities.join(', ')}`
              });
              continue;
            }

            const newTodoId = operation.todoId || uuidv4();
            const newTodo = {
              user_id: userId,
              todo_id: newTodoId,
              id: newTodoId, // Legacy compatibility
              title: operation.data.title,
              description: operation.data.description || '',
              status: operation.data.status || 'pending',
              priority: operation.data.priority || 'medium',
              due_date: operation.data.dueDate || null,
              created_at: now,
              updated_at: now
            };

            await dynamodb.put({
              TableName: TABLE_NAME,
              Item: newTodo,
              ConditionExpression: 'attribute_not_exists(todo_id)'
            }).promise();

            results.push({
              index: i,
              operation: 'create',
              success: true,
              todoId: newTodoId,
              data: {
                todoId: newTodo.todo_id,
                userId: newTodo.user_id,
                title: newTodo.title,
                description: newTodo.description,
                status: newTodo.status,
                priority: newTodo.priority,
                dueDate: newTodo.due_date,
                createdAt: newTodo.created_at,
                updatedAt: newTodo.updated_at
              }
            });
            break;

          case 'update':
            if (!operation.todoId) {
              results.push({
                index: i,
                operation: 'update',
                success: false,
                error: 'Missing required field: todoId'
              });
              continue;
            }

            if (!operation.data || Object.keys(operation.data).length === 0) {
              results.push({
                index: i,
                operation: 'update',
                success: false,
                error: 'Update data is required'
              });
              continue;
            }

            // Validate status and priority if provided
            if (operation.data.status && !validStatuses.includes(operation.data.status)) {
              results.push({
                index: i,
                operation: 'update',
                success: false,
                error: 'Invalid status value',
                details: `Status must be one of: ${validStatuses.join(', ')}`
              });
              continue;
            }

            if (operation.data.priority && !validPriorities.includes(operation.data.priority)) {
              results.push({
                index: i,
                operation: 'update',
                success: false,
                error: 'Invalid priority value',
                details: `Priority must be one of: ${validPriorities.join(', ')}`
              });
              continue;
            }

            // Build update expression
            const updateExpression = [];
            const expressionAttributeNames = {};
            const expressionAttributeValues = { ':updatedAt': now };

            Object.keys(operation.data).forEach(key => {
              const value = operation.data[key];
              switch (key) {
                case 'title':
                  updateExpression.push('#title = :title');
                  expressionAttributeNames['#title'] = 'title';
                  expressionAttributeValues[':title'] = value;
                  break;
                case 'description':
                  updateExpression.push('description = :description');
                  expressionAttributeValues[':description'] = value;
                  break;
                case 'status':
                  updateExpression.push('#status = :status');
                  expressionAttributeNames['#status'] = 'status';
                  expressionAttributeValues[':status'] = value;
                  break;
                case 'priority':
                  updateExpression.push('priority = :priority');
                  expressionAttributeValues[':priority'] = value;
                  break;
                case 'dueDate':
                  updateExpression.push('due_date = :dueDate');
                  expressionAttributeValues[':dueDate'] = value;
                  break;
              }
            });

            updateExpression.push('updated_at = :updatedAt');

            const updateParams = {
              TableName: TABLE_NAME,
              Key: { user_id: userId, todo_id: operation.todoId },
              UpdateExpression: `SET ${updateExpression.join(', ')}`,
              ExpressionAttributeValues: expressionAttributeValues,
              ConditionExpression: 'attribute_exists(todo_id)',
              ReturnValues: 'ALL_NEW'
            };

            if (Object.keys(expressionAttributeNames).length > 0) {
              updateParams.ExpressionAttributeNames = expressionAttributeNames;
            }

            result = await dynamodb.update(updateParams).promise();

            results.push({
              index: i,
              operation: 'update',
              success: true,
              todoId: operation.todoId,
              data: {
                todoId: result.Attributes.todo_id,
                userId: result.Attributes.user_id,
                title: result.Attributes.title,
                description: result.Attributes.description || '',
                status: result.Attributes.status,
                priority: result.Attributes.priority || 'medium',
                dueDate: result.Attributes.due_date || null,
                createdAt: result.Attributes.created_at,
                updatedAt: result.Attributes.updated_at
              }
            });
            break;

          case 'delete':
            if (!operation.todoId) {
              results.push({
                index: i,
                operation: 'delete',
                success: false,
                error: 'Missing required field: todoId'
              });
              continue;
            }

            await dynamodb.delete({
              TableName: TABLE_NAME,
              Key: { user_id: userId, todo_id: operation.todoId },
              ConditionExpression: 'attribute_exists(todo_id)'
            }).promise();

            results.push({
              index: i,
              operation: 'delete',
              success: true,
              todoId: operation.todoId
            });
            break;
        }

      } catch (operationError) {
        console.error(`Error in operation ${i}:`, operationError);

        let errorMessage = 'Operation failed';
        if (operationError.code === 'ConditionalCheckFailedException') {
          errorMessage = operation.operation === 'create' ? 'Todo already exists' : 'Todo not found';
        }

        results.push({
          index: i,
          operation: operation.operation,
          success: false,
          error: errorMessage,
          todoId: operation.todoId,
          details: process.env.NODE_ENV === 'development' ? operationError.message : undefined
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.length - successCount;

    console.log(`Batch operation completed: ${successCount} success, ${failureCount} failures`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        results,
        summary: {
          total: results.length,
          success: successCount,
          failures: failureCount
        }
      })
    };

  } catch (error) {
    console.error('Error in batch operation:', error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: 'Batch operation failed',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      })
    };
  }
};