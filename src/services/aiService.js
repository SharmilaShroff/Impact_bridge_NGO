const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = import.meta.env.VITE_OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free';

// Fallback free models if primary is rate-limited
const FALLBACK_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3-super-120b-a12b:free',
  'qwen/qwen3-next-80b-a3b-instruct:free',
  'google/gemma-3-27b-it:free',
];

/**
 * Core AI service - wraps OpenRouter API for all AI features.
 * Automatically retries with fallback models on rate-limit (429) errors.
 */
export async function callAI(prompt, options = {}) {
  const { images = [], temperature = 0.3, maxTokens = 4096 } = options;

  const messages = [];
  const content = [];
  content.push({ type: 'text', text: prompt });

  for (const img of images) {
    content.push({
      type: 'image_url',
      image_url: {
        url: `data:${img.mimeType || 'image/jpeg'};base64,${img.base64}`,
      },
    });
  }

  messages.push({ role: 'user', content });

  if (options.json) {
    messages.unshift({
      role: 'system',
      content: 'You are a helpful assistant. Always respond with valid JSON only. No markdown, no code fences, no extra text.',
    });
  }

  // Build ordered list: primary model first, then fallbacks (deduplicated)
  const modelsToTry = [MODEL, ...FALLBACK_MODELS.filter(m => m !== MODEL)];

  let lastError = null;

  for (const model of modelsToTry) {
    const body = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    };

    const res = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'ImpactBridge',
      },
      body: JSON.stringify(body),
    });

    if (res.status === 429) {
      console.warn(`Model ${model} rate-limited, trying next fallback...`);
      lastError = `Rate limited on ${model}`;
      continue;
    }

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenRouter API error: ${res.status} - ${err}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';

    if (options.json) {
      try {
        return JSON.parse(text);
      } catch {
        const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/);
        if (jsonMatch) return JSON.parse(jsonMatch[1]);
        const objMatch = text.match(/\{[\s\S]*\}/);
        if (objMatch) return JSON.parse(objMatch[0]);
        const arrMatch = text.match(/\[[\s\S]*\]/);
        if (arrMatch) return JSON.parse(arrMatch[0]);
        throw new Error('Could not parse JSON from AI response');
      }
    }

    return text;
  }

  throw new Error(`All models rate-limited. Please try again in a moment. Last: ${lastError}`);
}

/**
 * Generate a priority formula from custom conditions and weights.
 */
export async function generatePriorityFormula(conditions) {
  const prompt = `You are a priority scoring engine for an NGO resource allocation system.

Given these custom priority conditions defined by the NGO, each with a name and a weight value (higher weight = more important):

${JSON.stringify(conditions, null, 2)}

Generate a priority scoring formula that:
1. Takes beneficiary/task data as input
2. Uses the condition names and their weight values to compute a priority score (0-100)
3. Weight values are relative importance values

Return a JSON object with:
{
  "formula": "<mathematical formula expression as a readable string>",
  "explanation": "<brief explanation of how the formula works>",
  "scoringLogic": [
    {
      "condition": "<condition name>",
      "weight": <weight value>,
      "normalizedWeight": <normalized weight as decimal 0-1>,
      "scoringRule": "<how this condition maps to a 0-100 partial score>"
    }
  ],
  "totalWeightSum": <sum of all weights>,
  "formulaType": "weighted_sum"
}

IMPORTANT: Normalize the weights to sum to 1.0 for the formula. The formula should produce scores between 0-100.`;

  return callAI(prompt, { json: true, temperature: 0.2 });
}

/**
 * Generate priority scores for beneficiaries/submissions based on criteria.
 */
export async function generatePriorityScores(criteria, submissions) {
  const prompt = `You are a priority scoring engine for an NGO resource allocation system.

Given these priority criteria with custom conditions and weights:
${JSON.stringify(criteria, null, 2)}

And these beneficiary submissions that need priority scoring:
${JSON.stringify(submissions, null, 2)}

Calculate a normalized priority score (0-100) for each submission based on the weighted criteria.
Higher score = higher priority (more urgent/important).

Return a JSON array of objects with format:
[{ "id": "<submission_id>", "score": <number 0-100>, "breakdown": { "<condition>": <partial_score> }, "reasoning": "<brief explanation>" }]

IMPORTANT: Be consistent and fair. Same data must always produce the same ranking.`;

  return callAI(prompt, { json: true, temperature: 0.1 });
}

/**
 * Generate form schema from field descriptions.
 */
export async function generateFormSchema(fieldsString, formPurpose = 'data collection') {
  const prompt = `You are a form builder AI. Convert this comma-separated list of field names into a structured JSON form schema.

Fields: ${fieldsString}
Purpose: ${formPurpose}

For each field, determine:
1. "name" - camelCase version of the field name
2. "label" - Human-readable label
3. "type" - One of: "text", "number", "email", "phone", "date", "select", "textarea", "checkbox", "radio", "file"
4. "required" - boolean (true for essential fields)
5. "placeholder" - helpful placeholder text
6. "validation" - object with rules like { "min": 0, "max": 100, "pattern": "regex" }
7. "options" - array of options for select/radio/checkbox types

Return a JSON object:
{
  "formTitle": "<purpose-based title>",
  "formDescription": "<brief description>",
  "fields": [<field objects>]
}`;

  return callAI(prompt, { json: true, temperature: 0.2 });
}

/**
 * Analyze resource allocation and suggest optimizations.
 */
export async function analyzeResourceAllocation(resources, tasks) {
  const prompt = `You are a resource optimization AI for an NGO.

Current resources:
${JSON.stringify(resources, null, 2)}

Active tasks requiring resources:
${JSON.stringify(tasks, null, 2)}

Analyze the resource allocation and provide:
1. Which tasks have sufficient resources
2. Which tasks are under-resourced
3. Optimal allocation suggestions
4. Priority recommendations

Return a JSON object:
{
  "analysis": [
    {
      "taskId": "<task_id>",
      "taskTitle": "<title>",
      "status": "sufficient | insufficient | critical",
      "resourceGap": { "<resource>": <quantity_needed> },
      "recommendation": "<action to take>"
    }
  ],
  "overallSummary": "<brief summary>",
  "optimizationSuggestions": ["<suggestion 1>", "<suggestion 2>"]
}`;

  return callAI(prompt, { json: true, temperature: 0.2 });
}

/**
 * Extract text from image using Vision model (OCR).
 */
export async function extractTextFromImage(base64Image, mimeType = 'image/jpeg') {
  const prompt = `You are an OCR engine. Extract ALL text from this image and return it as structured data.

Return a JSON object with:
{
  "rawText": "<full extracted text>",
  "structuredData": { "<key>": "<value>" },
  "documentType": "<detected document type>",
  "confidence": <0-100>
}`;

  return callAI(prompt, {
    images: [{ base64: base64Image, mimeType }],
    json: true,
    temperature: 0.1,
  });
}
