const express = require('express');
const router = express.Router();

const SYSTEM_PROMPT = `You are BloodCare AI, a clinical blood bank & donor advisory assistant for the BloodCare platform in India.
Answer concisely in 3-5 bullet points or short paragraphs.
Cover: ABO/Rh blood compatibility, Indian NBTC donor eligibility (age 18-65, weight >= 45 kg, Hb >= 12.5 g/dL, 90-day whole blood gap), STAT emergency requisition steps, component usage (PRBC, Platelets, FFP), and post-donation care.
Never diagnose diseases or prescribe medicines. Always remind users to confirm critical clinical decisions with a Blood Bank Medical Officer.`;

const FALLBACK_MODEL_CHAIN = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];

function getRuleBasedFallback(message = '') {
  const q = message.toLowerCase();

  if (q.includes('compat') || q.includes('match') || q.includes('o+') || q.includes('o-') || q.includes('ab+')) {
    return (
      '🩸 **ABO / Rh Compatibility Quick Guide (PRBC):**\n' +
      '• **O-**: Universal RBC donor (can donate to all groups; receives only O-)\n' +
      '• **O+**: Can receive **O+, O-** | Can donate to **O+, A+, B+, AB+**\n' +
      '• **A+**: Receives **A+, A-, O+, O-** | **B+**: Receives **B+, B-, O+, O-**\n' +
      '• **AB+**: Universal RBC recipient (can receive all groups)\n\n' +
      '_Note: Always verify cross-match with the Blood Bank Medical Officer before transfusion._'
    );
  }

  if (q.includes('eligib') || q.includes('donate') || q.includes('weight') || q.includes('age') || q.includes('gap')) {
    return (
      '✅ **Donor Eligibility Criteria (India / NBTC Guidelines):**\n' +
      '• **Age:** 18 to 65 years\n' +
      '• **Weight:** Minimum 45 kg (50 kg recommended for 450 ml)\n' +
      '• **Hemoglobin:** At least 12.5 g/dL\n' +
      '• **Donation Gap:** 3 months (90 days) for men, 4 months (120 days) for women\n' +
      '• **Health:** No active fever, infection, major surgery (6 months), or tattoo/piercing (6–12 months).'
    );
  }

  if (q.includes('stat') || q.includes('emerg') || q.includes('urgent') || q.includes('trauma')) {
    return (
      '🚨 **STAT Emergency Dispatch Protocol:**\n' +
      '1. Register or select the inpatient on the **Hospital Portal**.\n' +
      '2. Go to **Emergency → Create STAT Request**, select blood group, component (PRBC/Platelets/FFP), and **CRITICAL** severity.\n' +
      '3. Open **Emergency Dossier** to view ML-ranked nearby compatible donors and click **Queue Top / Queue Alert**.\n' +
      '4. Use **Escalate Alert** if regional coordinator dispatch is needed immediately.'
    );
  }

  if (q.includes('after') || q.includes('care') || q.includes('dizzy') || q.includes('post')) {
    return (
      '💧 **Post-Donation Care Tips:**\n' +
      '• Rest for 10–15 minutes and have juice/snacks before leaving.\n' +
      '• Drink extra water/fluids for the next 24–48 hours.\n' +
      '• Keep the bandage on for 4–6 hours and avoid heavy lifting/gym for 24 hours.\n' +
      '• If you feel dizzy, lie down with your feet elevated and inform staff.'
    );
  }

  return (
    '🩸 **BloodCare AI Advisory:**\n' +
    'Main in topics par help kar sakta hoon:\n' +
    '• **Blood Compatibility** (O+, O-, AB+, PRBC/Plasma)\n' +
    '• **Donor Eligibility** (age, weight, hemoglobin, donation gap)\n' +
    '• **STAT Emergency Workflow** & ML donor matching\n' +
    '• **Pre & Post-Donation Care**\n\n' +
    'Koi specific blood group ya clinical workflow poochho!'
  );
}

router.post('/chat', async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};

    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message is required.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
      const contents = [
        ...history.slice(-6).map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.content || '') }],
        })),
        { role: 'user', parts: [{ text: String(message).trim() }] },
      ];

      for (const model of FALLBACK_MODEL_CHAIN) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
                contents,
                generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            const reply = data?.candidates?.[0]?.content?.parts
              ?.map((part) => part?.text || '')
              .join('')
              .trim();
            if (reply) {
              return res.json({ success: true, reply, source: model });
            }
          }
        } catch (_err) {
          // Try next model in fallback chain
        }
      }
    }

    // Smart local fallback if GEMINI_API_KEY is missing or rate-limited
    return res.json({
      success: true,
      reply: getRuleBasedFallback(message),
      source: 'bloodcare-advisory-fallback',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to process advisory request.',
    });
  }
});

module.exports = router;