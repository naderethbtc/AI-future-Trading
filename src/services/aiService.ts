import { GoogleGenAI, Type } from "@google/genai";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateMarketSignal() {
  const path = "signals";
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Analyze current crypto market conditions (BTC at $65k, ETH at $3.5k, bullish sentiment, high volume) and generate a high-confidence LONG or SHORT signal for a major pair. Return as JSON.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            asset: { type: Type.STRING },
            direction: { type: Type.STRING, enum: ["LONG", "SHORT"] },
            entryPrice: { type: Type.NUMBER },
            takeProfit: { type: Type.ARRAY, items: { type: Type.NUMBER } },
            stopLoss: { type: Type.NUMBER },
            leverage: { type: Type.NUMBER },
            confidence: { type: Type.NUMBER },
            reasoning: { type: Type.STRING },
            type: { type: Type.STRING, enum: ["FREE", "PREMIUM"] }
          },
          required: ["asset", "direction", "entryPrice", "takeProfit", "stopLoss", "confidence", "reasoning", "type"]
        }
      }
    });

    const signalData = JSON.parse(response.text);
    
    // Add to Firestore
    await addDoc(collection(db, path), {
      ...signalData,
      status: "active",
      createdAt: serverTimestamp()
    });

    return signalData;
  } catch (error) {
    console.error("AI Signal Generation Error:", error);
    if (error instanceof Error && error.message.includes('permission-denied')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    throw error;
  }
}

export async function getMarketAnalysis() {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Provide a concise 3-sentence market analysis for crypto futures traders based on current bullish trends and upcoming macro events.",
      config: {
        systemInstruction: "You are a professional crypto market analyst."
      }
    });
    return response.text;
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return "Market analysis currently unavailable. AI engine is recalibrating.";
  }
}
