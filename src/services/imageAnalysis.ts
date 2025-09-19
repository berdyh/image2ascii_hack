import { GoogleGenerativeAI } from "@google/generative-ai";
import { getLLMGateway } from "./llmGateway";

export interface ImageAnalysis {
  description: string;
  mainSubject: string;
  pose: string;
  environment: string;
  suggestedMovements: string[];
}

export class ImageAnalysisService {
  private googleAI: GoogleGenerativeAI;
  private llmGateway: ReturnType<typeof getLLMGateway>;

  constructor() {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY is required for image analysis');
    }
    this.googleAI = new GoogleGenerativeAI(apiKey);
    this.llmGateway = getLLMGateway();
  }

  /**
   * Analyze image using Google Gemini Vision
   */
  async analyzeWithGemini(imageBase64: string): Promise<ImageAnalysis> {
    try {
      const model = this.googleAI.getGenerativeModel({ 
        model: "gemini-2.0-flash-exp" 
      });

      const imageData = {
        inlineData: {
          data: imageBase64,
          mimeType: "image/jpeg"
        }
      };

      const analysisPrompt = `Analyze this image in detail. Respond with ONLY valid JSON in this exact format:

{
  "description": "detailed description of what you see",
  "mainSubject": "specific identification of the main character/object (if it's a known character like from Angry Birds, name them specifically)",
  "pose": "current pose, position, or stance",
  "environment": "background setting and environment",
  "suggestedMovements": [
    "subtle head tilt to the left",
    "gentle eye blink or gaze shift", 
    "slight breathing motion in chest",
    "minor expression change or lip movement",
    "small posture adjustment or shoulder shift"
  ]
}

CRITICAL: Respond with ONLY the JSON object, no other text before or after. Be very specific about identifying characters (e.g., "Red from Angry Birds" not just "bird character").`;

      const result = await model.generateContent([imageData, analysisPrompt]);
      const response = result.response.text();

      // Clean and parse JSON response
      try {
        // Remove any markdown formatting or extra text
        let cleanResponse = response.trim();
        
        // Remove markdown code blocks if present
        cleanResponse = cleanResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '');
        
        // Find JSON object in the response
        const jsonStart = cleanResponse.indexOf('{');
        const jsonEnd = cleanResponse.lastIndexOf('}') + 1;
        
        if (jsonStart >= 0 && jsonEnd > jsonStart) {
          const jsonText = cleanResponse.substring(jsonStart, jsonEnd);
          const analysis = JSON.parse(jsonText);
          console.log('✅ Successfully parsed JSON response');
          return analysis as ImageAnalysis;
        } else {
          throw new Error('No JSON object found in response');
        }
      } catch (parseError) {
        console.warn('⚠️ Failed to parse JSON response, falling back to text extraction');
        console.log('📝 Raw response preview:', response.substring(0, 200) + '...');
        return this.extractAnalysisFromText(response);
      }

    } catch (error: any) {
      console.warn('Gemini analysis failed:', error.message);
      throw error;
    }
  }

  /**
   * Analyze image using GPT-4V via LLM Gateway
   */
  async analyzeWithGPT4V(imageBase64: string): Promise<ImageAnalysis> {
    try {
      const analysisPrompt = `Analyze this image for creating subtle movement animations. Describe:

1. The main subject and their current pose
2. The environment/background
3. 5 specific, natural movements that would work for this scene

Focus on realistic, subtle movements like:
- Facial expressions (blinking, slight smile)
- Body movements (breathing, slight head turns)
- Clothing/hair sway
- Environmental interactions

Be specific to what you actually see in the image.`;

      const response = await this.llmGateway.analyzeImage(imageBase64, analysisPrompt);
      return this.extractAnalysisFromText(response);

    } catch (error: any) {
      console.warn('GPT-4V analysis failed:', error.message);
      throw error;
    }
  }

  /**
   * Main analysis method that tries multiple approaches
   */
  async analyzeImage(imageBase64: string): Promise<ImageAnalysis> {
    // Try Gemini first
    try {
      console.log('🔍 Analyzing image with Google Gemini...');
      const geminiAnalysis = await this.analyzeWithGemini(imageBase64);
      console.log('✅ Gemini analysis successful');
      return geminiAnalysis;
    } catch (geminiError) {
      console.warn('Gemini analysis failed, trying GPT-4V...');
      
      // Fallback to GPT-4V
      try {
        console.log('🔍 Analyzing image with GPT-4V...');
        const gpt4vAnalysis = await this.analyzeWithGPT4V(imageBase64);
        console.log('✅ GPT-4V analysis successful');
        return gpt4vAnalysis;
      } catch (gpt4vError) {
        console.warn('Both vision models failed, using fallback analysis');
        
        // Final fallback - generate generic movements
        return this.getFallbackAnalysis();
      }
    }
  }

  /**
   * Extract analysis from text response when JSON parsing fails
   */
  private extractAnalysisFromText(text: string): ImageAnalysis {
    const defaultMovements = [
      "Slight head turn to the left",
      "Gentle breathing motion", 
      "Subtle facial expression change",
      "Minor eye movement or blink",
      "Soft posture adjustment"
    ];

    // Try to extract specific information from the text
    const description = this.extractDescription(text);
    const mainSubject = this.extractMainSubject(text);
    const pose = this.extractPose(text);
    const environment = this.extractEnvironment(text);
    const extractedMovements = this.extractMovementsFromText(text);
    
    return {
      description: description || text.substring(0, 200) + "...",
      mainSubject: mainSubject || "Character in image",
      pose: pose || "Current position",
      environment: environment || "Scene background", 
      suggestedMovements: extractedMovements.length >= 5 ? extractedMovements : defaultMovements
    };
  }

  /**
   * Extract movement suggestions from text
   */
  private extractMovementsFromText(text: string): string[] {
    const movements: string[] = [];
    
    // Look for numbered lists or bullet points
    const lines = text.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      // Match patterns like "1. Movement" or "- Movement" or "• Movement"
      if (/^[\d\-•\*]\s*\.?\s*/.test(trimmed)) {
        const movement = trimmed.replace(/^[\d\-•\*]\s*\.?\s*/, '').trim();
        if (movement.length > 0 && movement.length < 100) {
          movements.push(movement);
        }
      }
    }

    return movements.slice(0, 5); // Return max 5 movements
  }

  /**
   * Extract description from text
   */
  private extractDescription(text: string): string | null {
    const patterns = [
      /description[^:]*:\s*["']?([^"'\n.]+)/i,
      /this image shows?\s+([^.]+)/i,
      /the image depicts?\s+([^.]+)/i,
      /^([^.]+\.)/m // First sentence
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    return null;
  }

  /**
   * Extract main subject from text
   */
  private extractMainSubject(text: string): string | null {
    const patterns = [
      /mainSubject[^:]*:\s*["']?([^"'\n,]+)/i,
      /main (?:character|subject|figure)[^:]*:\s*["']?([^"'\n,]+)/i,
      /(red from angry birds|angry birds?|red bird)/i,
      /(character|figure|person|bird|animal)\s+(?:is|appears|looks)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    return null;
  }

  /**
   * Extract pose from text
   */
  private extractPose(text: string): string | null {
    const patterns = [
      /pose[^:]*:\s*["']?([^"'\n,]+)/i,
      /(?:standing|sitting|lying|positioned|posed)\s+([^.]+)/i,
      /current (?:pose|position)[^:]*:\s*["']?([^"'\n,]+)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    return null;
  }

  /**
   * Extract environment from text
   */
  private extractEnvironment(text: string): string | null {
    const patterns = [
      /environment[^:]*:\s*["']?([^"'\n,]+)/i,
      /background[^:]*:\s*["']?([^"'\n,]+)/i,
      /setting[^:]*:\s*["']?([^"'\n,]+)/i,
      /(?:in front of|against|surrounded by)\s+([^.]+)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    return null;
  }

  /**
   * Fallback analysis when all vision models fail
   */
  private getFallbackAnalysis(): ImageAnalysis {
    return {
      description: "Unable to analyze image content",
      mainSubject: "Unknown subject",
      pose: "Static pose",
      environment: "Unknown environment",
      suggestedMovements: [
        "Gentle breathing motion in chest area",
        "Slight eye movement or blink",
        "Minor head turn to one side",
        "Subtle facial expression change",
        "Soft overall posture adjustment"
      ]
    };
  }
}

// Export singleton instance
let _imageAnalysisInstance: ImageAnalysisService | null = null;

export function getImageAnalysis(): ImageAnalysisService {
  if (!_imageAnalysisInstance) {
    _imageAnalysisInstance = new ImageAnalysisService();
  }
  return _imageAnalysisInstance;
}
