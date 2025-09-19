import axios from 'axios';

export interface LLMGatewayConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LLMGatewayRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  max_tokens?: number;
  temperature?: number;
  stream?: boolean;
}

export interface LLMGatewayResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class LLMGatewayService {
  private config: LLMGatewayConfig;

  constructor(config?: Partial<LLMGatewayConfig>) {
    this.config = {
      apiKey: process.env.LLM_GATEWAY_API_KEY || '',
      baseUrl: process.env.LLM_GATEWAY_BASE_URL || 'https://api.llmgateway.io/v1',
      model: process.env.LLM_GATEWAY_MODEL || 'gpt-5',
      maxTokens: 1000,
      temperature: 0.7,
      ...config
    };

    if (!this.config.apiKey) {
      throw new Error('LLM Gateway API key is required. Set LLM_GATEWAY_API_KEY in your .env file.');
    }
  }

  /**
   * Generate a response using the LLM Gateway
   */
  async generateResponse(
    prompt: string,
    systemPrompt?: string,
    options?: Partial<LLMGatewayRequest>
  ): Promise<string> {
    const messages: LLMGatewayRequest['messages'] = [];

    if (systemPrompt) {
      messages.push({
        role: 'system',
        content: systemPrompt
      });
    }

    messages.push({
      role: 'user',
      content: prompt
    });

    const request: LLMGatewayRequest = {
      model: this.config.model,
      messages,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
      ...options
    };

    try {
      const response = await axios.post<LLMGatewayResponse>(
        `${this.config.baseUrl}/chat/completions`,
        request,
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000, // 30 second timeout
        }
      );

      if (response.data.choices && response.data.choices.length > 0) {
        return response.data.choices[0].message.content;
      } else {
        throw new Error('No response generated from LLM Gateway');
      }
    } catch (error: any) {
      if (error.response) {
        const status = error.response.status;
        const statusText = error.response.statusText;
        const errorData = error.response.data;
        
        console.error('LLM Gateway API Error Details:', {
          status,
          statusText,
          url: `${this.config.baseUrl}/chat/completions`,
          request: JSON.stringify(request, null, 2),
          response: JSON.stringify(errorData, null, 2)
        });
        
        const errorMessage = errorData?.error?.message || errorData?.message || error.message;
        throw new Error(`LLM Gateway API error (${status} ${statusText}): ${errorMessage}`);
      }
      throw error;
    }
  }

  /**
   * Generate multiple variations of a prompt
   */
  async generatePromptVariations(
    basePrompt: string,
    count: number = 5,
    systemPrompt?: string
  ): Promise<string[]> {
    const variationPrompt = `Generate ${count} unique variations of the following prompt. Each variation should be distinct but maintain the core intent. Return only the variations, one per line:

${basePrompt}`;

    const response = await this.generateResponse(variationPrompt, systemPrompt, {
      temperature: 0.8, // Higher temperature for more creative variations
      max_tokens: 2000
    });

    // Split response into individual variations and clean them up
    const variations = response
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0 && !line.match(/^\d+\./)) // Remove numbered lists
      .slice(0, count);

    // If we don't have enough variations, generate more
    if (variations.length < count) {
      const additionalCount = count - variations.length;
      const additionalPrompt = `Generate ${additionalCount} more unique variations of this prompt:

${basePrompt}

Return only the variations, one per line:`;

      const additionalResponse = await this.generateResponse(additionalPrompt, systemPrompt, {
        temperature: 0.8,
        max_tokens: 1000
      });

      const additionalVariations = additionalResponse
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0 && !line.match(/^\d+\./))
        .slice(0, additionalCount);

      variations.push(...additionalVariations);
    }

    return variations.slice(0, count);
  }

  /**
   * Generate a system prompt for image editing
   */
  async generateSystemPrompt(): Promise<string> {
    const prompt = `Create a system prompt for an AI image editor that creates subtle, controlled image variations. Focus on:
- Maintaining subject identity and composition
- Subtle, natural changes
- Consistency across variations
- Professional image-to-image editing

Return only the system prompt.`;

    return await this.generateResponse(prompt, undefined, {
      temperature: 0.5,
      max_tokens: 500
    });
  }

  /**
   * Generate prompts for a specific pack type
   */
  async generatePromptPack(
    packType: 'subtle_motion' | 'ascii_optimized' | 'stylized_minimal',
    subjectHint?: string,
    styleHint?: string
  ): Promise<{ basePrompt: string; variantPrompts: string[] }> {
    const packDescriptions = {
      subtle_motion: 'subtle motion effects with gentle movement variations that create a sense of life and movement',
      ascii_optimized: 'optimizations for ASCII art conversion with high contrast, clear edges, and enhanced character mapping',
      stylized_minimal: 'minimal stylized effects while preserving the original essence, like shadow drift and color temperature shifts'
    };

    const basePromptRequest = `Create a base prompt for image editing focusing on ${packDescriptions[packType]}.${subjectHint ? ` Subject: ${subjectHint}` : ''}${styleHint ? ` Style: ${styleHint}` : ''}

Return only the prompt.`;

    const basePrompt = await this.generateResponse(basePromptRequest, undefined, {
      temperature: 0.6,
      max_tokens: 1000
    });

    const variantRequest = `Generate 5 contextual image editing instructions for ${packType} pack. Make them specific actions that create meaningful variations of actual image content.

Good examples:
- "Make the person slightly turn their head left"
- "Add gentle breeze to hair/clothing"
- "Create subtle zoom-in on main subject"
- "Add soft glow around main character"
- "Blur background, keep subject sharp"

Bad examples (too technical):
- "Apply +3 degree rotation"
- "Increase clarity by +8"
- "Warm white balance +250K"

Return 5 instructions, one per line, no numbering.`;

    const variantResponse = await this.generateResponse(variantRequest, undefined, {
      temperature: 0.8,
      max_tokens: 1000
    });

    const variantPrompts = variantResponse
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .slice(0, 5);

    return {
      basePrompt: basePrompt.trim(),
      variantPrompts: variantPrompts.length === 5 ? variantPrompts : [
        ...variantPrompts,
        ...Array(5 - variantPrompts.length).fill('Apply a subtle enhancement to the image')
      ]
    };
  }

  /**
   * Generate an image using LLM Gateway with Gemini 2.5 Flash Image
   */
  async generateImage(
    baseImageBase64: string,
    prompt: string,
    seed?: number
  ): Promise<Buffer> {
    const request = {
      model: 'gemini-2.5-flash-image-preview',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/png;base64,${baseImageBase64}`
              }
            }
          ]
        }
      ],
      max_tokens: 1000,
      temperature: 0.7,
      ...(seed && { seed })
    };

    try {
      const response = await axios.post(
        `${this.config.baseUrl}/chat/completions`,
        request,
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 60000, // 60 second timeout for image generation
        }
      );

      if (response.data.choices && response.data.choices.length > 0) {
        const choice = response.data.choices[0];
        
        // Log the response structure for debugging (only if content exists)
        if (choice.message?.content) {
          console.log('LLM Gateway Response Structure:', JSON.stringify({
            choice: {
              message: {
                role: choice.message?.role,
                content: typeof choice.message?.content === 'string' 
                  ? `string (length: ${choice.message.content.length})` 
                  : choice.message?.content
              }
            }
          }, null, 2));
        }
        
        // Look for image data in the response
        if (choice.message?.content) {
          // Handle different response formats
          if (typeof choice.message.content === 'string') {
            // Check if it's a valid base64 string
            if (choice.message.content.length > 100 && /^[A-Za-z0-9+/]*={0,2}$/.test(choice.message.content)) {
              try {
                return Buffer.from(choice.message.content, 'base64');
              } catch {
                throw new Error('Invalid base64 image data format');
              }
            } else {
              throw new Error(`Content is text, not image data: ${choice.message.content.substring(0, 200)}...`);
            }
          } else if (Array.isArray(choice.message.content)) {
            // If content is an array, look for image parts
            const imagePart = choice.message.content.find(part => 
              part.type === 'image_url' || part.type === 'image' || part.type === 'image_base64'
            );
            if (imagePart?.image_url?.url) {
              const base64Data = imagePart.image_url.url.replace(/^data:image\/[a-z]+;base64,/, '');
              return Buffer.from(base64Data, 'base64');
            } else if (imagePart?.data) {
              return Buffer.from(imagePart.data, 'base64');
            }
          }
        }
        
        throw new Error('No image data found in response - the model may not support image generation via LLM Gateway');
      } else {
        throw new Error('No response generated from LLM Gateway');
      }
    } catch (error: any) {
      if (error.response) {
        const status = error.response.status;
        const statusText = error.response.statusText;
        const errorData = error.response.data;
        
        console.error('LLM Gateway Image Generation Error:', {
          status,
          statusText,
          url: `${this.config.baseUrl}/chat/completions`,
          request: JSON.stringify(request, null, 2),
          response: JSON.stringify(errorData, null, 2)
        });
        
        const errorMessage = errorData?.error?.message || errorData?.message || error.message;
        throw new Error(`LLM Gateway image generation error (${status} ${statusText}): ${errorMessage}`);
      }
      throw error;
    }
  }

  /**
   * Analyze an image using vision models to understand its content
   */
  async analyzeImage(
    imageBase64: string,
    analysisPrompt: string = "Describe this image in detail, focusing on the main subject, their pose, environment, and what kind of natural movements would make sense for this scene."
  ): Promise<string> {
    // Try GPT-4V first via LLM Gateway
    try {
      const request = {
        model: 'gpt-5',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: analysisPrompt
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${imageBase64}`
                }
              }
            ]
          }
        ],
        max_tokens: 1000,
        temperature: 0.3
      };

      const response = await axios.post<LLMGatewayResponse>(
        `${this.config.baseUrl}/chat/completions`,
        request,
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      if (response.data.choices && response.data.choices.length > 0) {
        return response.data.choices[0].message.content;
      } else {
        throw new Error('No response from vision model');
      }
    } catch (error: any) {
      console.warn('GPT-4V analysis failed, falling back to text-only analysis:', error.message);
      
      // Fallback to basic text generation without image
      return await this.generateResponse(
        `Assume this is an image that needs movement-based animation prompts. Generate a description focusing on what natural movements might work for creating subtle animation frames: ${analysisPrompt}`,
        'You are an expert in image analysis and animation. Provide detailed descriptions of potential movements.',
        { temperature: 0.5, max_tokens: 500 }
      );
    }
  }

  /**
   * Test the connection to LLM Gateway
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.generateResponse('Hello, this is a test message.', undefined, {
        max_tokens: 10
      });
      return true;
    } catch (error) {
      console.error('LLM Gateway connection test failed:', error);
      return false;
    }
  }
}

// Export a function to get the LLM Gateway instance (lazy loading)
let _llmGatewayInstance: LLMGatewayService | null = null;

export function getLLMGateway(): LLMGatewayService {
  if (!_llmGatewayInstance) {
    _llmGatewayInstance = new LLMGatewayService();
  }
  return _llmGatewayInstance;
}

// Export a default instance for backward compatibility (only if API key is available)
export const llmGateway = process.env.LLM_GATEWAY_API_KEY ? getLLMGateway() : null;
