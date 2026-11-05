const fs = require('fs');
const readline = require('readline');
async function processLineByLine() {
  const fileStream = fs.createReadStream('C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\1fc48920-5a85-4a03-9784-6724da78d668\\.system_generated\\logs\\transcript_full.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
  for await (const line of rl) {
    if (line.includes('razorpay.workflow.test.js') && line.includes('File Path:')) {
      const parsed = JSON.parse(line);
      if (parsed.content) {
          const match = parsed.content.match(/Showing lines 1 to \d+\n((?:.*\n)+)The above content shows the entire, complete file contents/);
          if (match && match[1]) {
             let text = match[1].split('\n').map(l => l.replace(/^\d+:\s/, '')).join('\n');
             text = text.replace(/}\);\s*}\);\s*$/, '');
             text += `\n  it('8. Missing Razorpay webhook secret rejects gracefully', async () => {\n    delete process.env.PAYMENT_WEBHOOK_SECRET; \n    const payloadStr = JSON.stringify({ event: 'payment.captured' });\n    const res = await request(app).post('/api/v1/payments/webhooks/razorpay').set('x-razorpay-signature', 'some_sig').set('x-razorpay-event-id', 'ev8').set('Content-Type', 'application/json').send(payloadStr);\n    expect(res.status).toBe(500);\n    expect(res.text).toBe('Webhook configuration missing');\n    process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_mock';\n  });\n\n  it('9. Missing Razorpay API secret rejects signature verification', async () => {\n    delete process.env.PAYMENT_PROVIDER_KEY_SECRET; \n    const res = await request(app).post('/api/v1/payments/payments/some_txn_id/verify').set('Authorization', \`Bearer \${userToken}\`).send({ providerOrderId: 'order_1', providerPaymentId: 'pay_1', providerSignature: 'sig_1' });\n    expect(res.status).toBe(500);\n    expect(res.body.message).toContain('Razorpay configuration missing'); \n    process.env.PAYMENT_PROVIDER_KEY_SECRET = 'rzp_secret_mock';\n  });\n});\n`;
             fs.writeFileSync('tests/razorpay.workflow.test.js', text);
             console.log('Restored');
             return;
          }
      }
    }
  }
}
processLineByLine();
