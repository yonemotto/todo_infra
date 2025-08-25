// Direct debug test without setup.js interference
console.log('=== Direct Debug Test Starting ===');

const AWS = require('aws-sdk-mock');

process.env.DYNAMODB_TABLE_NAME = 'todo-api-dev-todos';
process.env.NODE_ENV = 'test';
process.env.REGION = 'ap-northeast-1';

console.log('Setting up mocks...');

// Mock GET operation with detailed logging
AWS.mock('DynamoDB.DocumentClient', 'get', (params, callback) => {
  console.log('=== GET MOCK CALLED ===');
  console.log('Params received:', JSON.stringify(params, null, 2));
  
  const response = {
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
  };
  
  console.log('Returning response:', JSON.stringify(response, null, 2));
  callback(null, response);
});

console.log('Loading get handler...');
const getHandler = require('../functions/get/index').handler;

describe('Direct Debug Test', () => {
  afterAll(() => {
    AWS.restore();
  });

  test('should debug get function directly', async () => {
    console.log('=== STARTING GET TEST ===');
    
    const event = {
      pathParameters: { id: 'test-id' },
      queryStringParameters: null,
      headers: { 'Content-Type': 'application/json' },
      httpMethod: 'GET'
    };

    console.log('Event:', JSON.stringify(event, null, 2));
    console.log('Calling handler...');
    
    const result = await getHandler(event);
    
    console.log('=== RESULT ===');
    console.log('Status:', result.statusCode);
    console.log('Body:', result.body);
    console.log('Headers:', JSON.stringify(result.headers, null, 2));
    
    expect(result.statusCode).toBe(200);
  });
});