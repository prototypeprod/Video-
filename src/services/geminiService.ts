import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

// We must create a new instance right before making an API call to ensure it uses the most up-to-date API key from the dialog.
const getAi = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateStoryboard(concept: string, character: string, numScenes: number = 3): Promise<any[]> {
  const ai = getAi();
  
  const prompt = `You are a top-tier music video director for a major American record label.
The user wants to create a music video based on this concept/lyrics:
"${concept}"

CRITICAL: The video features this main character/subject throughout all scenes. You MUST maintain strict consistency:
"${character}"

Create a storyboard with ${numScenes} distinct scenes.
For each scene, provide:
1. A brief description of what happens.
2. A highly detailed, cinematic visual prompt that will be used to generate an image and video. 
IMPORTANT: The visual prompt MUST explicitly include the physical description of the main character to ensure consistency across the video. Describe the lighting, camera angle, environment, and mood in vivid detail.

Return a JSON array of objects with 'description' and 'visualPrompt' properties.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-pro-preview',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            visualPrompt: { type: Type.STRING },
          },
          required: ['description', 'visualPrompt'],
        },
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");
  return JSON.parse(text);
}

export async function generateImage(prompt: string): Promise<string> {
  const ai = getAi();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: {
      parts: [{ text: prompt }],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
        imageSize: "1K"
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return part.inlineData.data; // base64
    }
  }
  throw new Error("No image generated");
}

export async function generateVideo(prompt: string, imageBase64: string): Promise<string> {
  const ai = getAi();
  let operation = await ai.models.generateVideos({
    model: 'veo-3.1-fast-generate-preview',
    prompt: prompt,
    image: {
      imageBytes: imageBase64,
      mimeType: 'image/jpeg',
    },
    config: {
      numberOfVideos: 1,
      resolution: '1080p',
      aspectRatio: '16:9'
    }
  });

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 10000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!downloadLink) throw new Error("No video generated");

  const apiKey = process.env.GEMINI_API_KEY;
  const response = await fetch(downloadLink, {
    method: 'GET',
    headers: {
      'x-goog-api-key': apiKey || '',
    },
  });
  
  if (!response.ok) throw new Error("Failed to download video");
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
