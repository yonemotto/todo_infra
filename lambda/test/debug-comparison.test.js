// Debug test to compare create and get function mocking
const AWS = require('aws-sdk-mock');

process.env.DYNAMODB_TABLE_NAME = 'todo-api-dev-todos';
process.env.NODE_ENV = 'test';
process.env.REGION = 'ap-northeast-1';

// Mock both operations
AWS.mock('DynamoDB.DocumentClient', 'put', (params, callback) => {
  console.log('PUT mock called with params:', JSON.stringify(params, null, 2));
  callback(null, {});
});

AWS.mock('DynamoDB.DocumentClient', 'get', (params, callback) => {
  console.log('GET mock called with params:', JSON.stringify(params, null, 2));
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

const createHandler = require('../functions/create/index').handler;
const getHandler = require('../functions/get/index').handler;

describe('Debug Comparison Test', () => {
  afterAll(() => {
    AWS.restore();
  });

  test('should test create function (known working)', async () => {
    const event = {
      body: JSON.stringify({ title: 'Test Todo' }),
      pathParameters: null,
      queryStringParameters: null,
      headers: { 'Content-Type': 'application/json' },
      httpMethod: 'POST'
    };

    const result = await createHandler(event);
    console.log('CREATE result status:', result.statusCode);
    
    expect(result.statusCode).toBe(201);
  });

  test('should test get function (currently failing)', async () => {
    const event = {
      pathParameters: { id: 'test-id' },
      queryStringParameters: null,
      headers: { 'Content-Type': 'application/json' },
      httpMethod: 'GET'
    };

    const result = await getHandler(event);
    console.log('GET result status:', result.statusCode);
    console.log('GET result body:', result.body);
    
    if (result.statusCode !== 200) {
      throw new Error(`GET failed with status ${result.statusCode}: ${result.body}`);
    }
    
    expect(result.statusCode).toBe(200);
  });
});