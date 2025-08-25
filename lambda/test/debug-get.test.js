// Debug test for get function
process.env.DYNAMODB_TABLE_NAME = 'todo-api-dev-todos';
process.env.NODE_ENV = 'test';
process.env.REGION = 'ap-northeast-1';

const AWS = require('aws-sdk-mock');

// Mock DynamoDB operations - always return item to test path
AWS.mock('DynamoDB.DocumentClient', 'get', (params, callback) => {
  console.log('DynamoDB mock called with params:', JSON.stringify(params, null, 2));
  // Always return an item for now
  callback(null, {
    Item: {
      user_id: 'default-user',
      todo_id: 'test-id',
      id: 'test-id',
      title: 'Test Todo',
      description: 'Test Description',
      status: 'pending',
      priority: 'medium',
      created_at: '2023-01-01T00:00:00.000Z',
      updated_at: '2023-01-01T00:00:00.000Z'
    }
  });
});

const { handler } = require('../functions/get/index');

describe('Debug Get Test', () => {
  afterAll(() => {
    AWS.restore();
  });

  test('should debug get todo', async () => {
    const event = {
      pathParameters: { 
        userId: 'default-user',
        todoId: 'test-id'
      },
      queryStringParameters: null,
      headers: { 'Content-Type': 'application/json' },
      httpMethod: 'GET'
    };

    const result = await handler(event);
    
    if (result.statusCode !== 200) {
      const body = JSON.parse(result.body);
      throw new Error(`Expected 200, got ${result.statusCode}: ${body.error || body.message}`);
    }
    
    expect(result.statusCode).toBe(200);
  });
});