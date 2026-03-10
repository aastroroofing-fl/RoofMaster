import { GoogleGenAI, Type } from "@google/genai";
import { RoofAnalysis } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export const analyzeRoofImage = async (base64Image: string): Promise<RoofAnalysis> => {
  if (!apiKey) {
    console.warn("No API Key found. Returning mock analysis.");
    return {
      material: "Unknown (Missing API Key)",
      condition: "N/A",
      pitchEstimate: "N/A",
      summary: "Please configure your API Key to get AI insights.",
    };
  }

  // Remove data URL prefix if present for the API call
  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png', // Assuming PNG for simplicity, API handles others
              data: cleanBase64,
            },
          },
          {
            text: `Analyze this roof image for a professional roofing report. 
            Identify the roofing material (e.g., Asphalt Shingle, Metal, Tile).
            Estimate the roof pitch visually (e.g., Flat, Low, Medium, Steep).
            Identify any visible condition issues (e.g., Good, Aging, Moss, Missing Shingles).
            Provide a professional 2-sentence summary of the roof's visual state.`
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            material: { type: Type.STRING },
            condition: { type: Type.STRING },
            pitchEstimate: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
          required: ["material", "condition", "pitchEstimate", "summary"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    return JSON.parse(text) as RoofAnalysis;

  } catch (error) {
    console.error("Error analyzing roof:", error);
    return {
      material: "Analysis Failed",
      condition: "Unknown",
      pitchEstimate: "Unknown",
      summary: "Could not generate analysis at this time.",
    };
  }
};
