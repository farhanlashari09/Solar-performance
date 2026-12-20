import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSolarAIResponse, generateSolarAIResponseWithProvider, isSolarDomainQuery } from '../aiBrain.js';

test('local assistant handles open-ended inverter, billing, and maintenance questions', () => {
  const inverter = generateSolarAIResponse('My inverter shows error code E04');
  assert.match(inverter.reply, /exact error code/i);
  assert.match(inverter.reply, /do not open/i);

  const billing = generateSolarAIResponse('Why is my electricity bill still high after net metering?');
  assert.match(billing.reply, /imported units/i);

  const maintenance = generateSolarAIResponse('Can rain clean dust off my panels?');
  assert.match(maintenance.reply, /rain does not always/i);

  assert.equal(isSolarDomainQuery('Inverter error code E04'), true);
  assert.equal(isSolarDomainQuery('میرا انورٹر خرابی دکھا رہا ہے'), true);
});

test('assistant marks electrical emergencies and preserves local guidance without an API key', async () => {
  const local = await generateSolarAIResponseWithProvider('I see sparks near my solar inverter', 'en', { apiKey: '' });
  assert.equal(local.isWarning, true);
  assert.match(local.reply, /move away/i);
});

test('configured assistant provider receives only the question and selected language', async () => {
  let requestBody;
  const response = await generateSolarAIResponseWithProvider('How does panel shading affect output?', 'ur', {
    apiKey: 'test-key',
    model: 'test-model',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://api.openai.com/v1/chat/completions');
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Shade reduces panel output.' } }] }),
      };
    },
  });
  assert.equal(response.reply, 'Shade reduces panel output.');
  assert.equal(requestBody.model, 'test-model');
  assert.match(requestBody.messages[1].content, /Selected language: ur/);
  assert.match(requestBody.messages[1].content, /panel shading/);
  assert.equal(JSON.stringify(requestBody).includes('user@example.test'), false);
});
