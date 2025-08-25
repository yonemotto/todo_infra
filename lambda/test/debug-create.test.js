const AWS = require('aws-sdk-mock');

beforeAll(() => {
  AWS.mock('DynamoDB.DocumentClient', 'put', (params, callback) => {
    console.log('DynamoDB put mock called with:', JSON.stringify(params, null, 2));
    callback(null, {});
  });
});

afterAll(() => {
  AWS.restore('DynamoDB.DocumentClient');
});

const { handler } = require('../functions/create/index');

describe('Debug Create Test', () => {
  test('should debug create response', async () => {
    const event = {
      body: JSON.stringify({ title: 'Test Todo' }),
      pathParameters: { 
        userId: 'test-user'
      },
      queryStringParameters: null,
      headers: { 'Content-Type': 'application/json' },
      httpMethod: 'POST'
    };

    const result = await handler(event);
    
    console.log('Full result:', JSON.stringify(result, null, 2));
    
    if (result.statusCode !== 201) {
      console.log('Error occurred:', result.body);
      const errorBody = JSON.parse(result.body);
      console.log('Error details:', errorBody.details);
    }
  });
});