// Debug test without console mocking - bypass setup.js
const AWS = require('aws-sdk-mock');

// Set up environment directly
process.env.DYNAMODB_TABLE_NAME = 'todo-api-dev-todos';
process.env.NODE_ENV = 'test';
process.env.REGION = 'ap-northeast-1';

// Mock before any AWS SDK initialization  
AWS.mock('DynamoDB.DocumentClient', 'put', (params, callback) => {
  console.log('Mock put called with params:', params);
  callback(null, {});
});

// Now require the handler
const { handler } = require('../functions/create/index');

describe('Debug Create Test No Console Mock', () => {
  afterAll(() => {
    AWS.restore();
  });

  test('should debug create todo', async () => {
    const event = {
      body: JSON.stringify({ title: 'Debug Todo' }),
      pathParameters: null,
      queryStringParameters: null,
      headers: { 'Content-Type': 'application/json' },
      httpMethod: 'POST'
    };

    const result = await handler(event);
    
    if (result.statusCode === 500) {
      const body = JSON.parse(result.body);
      throw new Error(`Handler failed with 500: ${body.details || body.error}`);
    }
    
    expect(result.statusCode).toBe(201);
  });
});