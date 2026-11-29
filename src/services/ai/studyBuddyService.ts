import { GoogleGenAI } from '@google/genai';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export async function askStudyBuddy(params: {
  lessonTitle: string;
  lessonContentText: string;
  userQuery: string;
  chatHistory: Array<{ role: 'user' | 'model'; text: string }>;
}): Promise<string> {
  const { lessonTitle, lessonContentText, userQuery, chatHistory } = params;

  if (!apiKey) {
    return 'Gemini API key is not configured. Please check your AI Studio secrets / environment configuration.';
  }

  try {
    const historyFormatted = chatHistory
      .map((msg) => `${msg.role === 'user' ? 'Student' : 'Study Buddy'}: ${msg.text}`)
      .join('\n');

    const prompt = `You are NexaLearn Study Buddy, an expert AI tutor helping a student master the lesson titled "${lessonTitle}".

Lesson Content Reference:
"""
${lessonContentText.slice(0, 15000)}
"""

Previous Chat History:
${historyFormatted}

Student Question: ${userQuery}

Instructions:
- Provide an accurate, pedagogical, and clear explanation based strictly on the lesson content above or core concepts related to it.
- Keep your tone encouraging and concise.
- Use markdown formatting (bolding, code blocks, bullet points) when helpful.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "I'm sorry, I couldn't generate a response right now. Please try again.";
  } catch (err) {
    console.error('Study Buddy AI error:', err);
    return `Error connecting to Study Buddy AI: ${err instanceof Error ? err.message : String(err)}`;
  }
}

export interface FlashcardItem {
  front: string;
  back: string;
}

export async function generateLessonFlashcards(params: {
  lessonTitle: string;
  lessonContentText: string;
}): Promise<FlashcardItem[]> {
  const { lessonTitle, lessonContentText } = params;
  if (!apiKey) {
    throw new Error('Gemini API key is not configured.');
  }

  const prompt = `You are an expert curriculum designer. Generate a set of 5 to 8 rigorous digital flashcards for the lesson titled "${lessonTitle}".
Base the flashcards strictly on the lesson content below.

Lesson Content:
"""
${lessonContentText.slice(0, 15000)}
"""

Output format: Return ONLY a valid JSON array of objects with keys "front" and "back". Do not include markdown code blocks or extra text, just the raw JSON array.
Example: [{"front": "What is X?", "back": "X is Y."}]`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  const text = (response.text || '').trim();
  const cleaned = text.replace(/^```json\s*|^```\s*|\s*```$/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      return parsed.map((item: { front?: string; back?: string }) => ({
        front: item.front || 'Question',
        back: item.back || 'Answer',
      }));
    }
  } catch (err) {
    console.error('Failed to parse flashcards JSON:', cleaned, err);
  }

  return [
    { front: `What are the core concepts of ${lessonTitle}?`, back: 'Review the lesson content blocks for detailed explanations.' },
    { front: 'Key Takeaway', back: 'Practice active recall and review your personal notes.' },
  ];
}
