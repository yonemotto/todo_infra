// Debug test to understand the 500 errors
const AWS = require('aws-sdk-mock');

// Mock before any AWS SDK initialization  
AWS.mock('DynamoDB.DocumentClient', 'put', (params, callback) => {
  console.log('Mock put called with params:', params);
  callback(null, {});
});

// Now require the handler
const { handler } = require('../functions/create/index');

describe('Debug Create Test', () => {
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
    console.log('Handler result:', JSON.stringify(result, null, 2));
    
    if (result.statusCode === 500) {
      const body = JSON.parse(result.body);
      console.log('Error details:', body.details);
    }
    
    expect(result.statusCode).toBe(201);
  });
});