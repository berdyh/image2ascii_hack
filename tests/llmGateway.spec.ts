import { describe, it, expect, jest, beforeEach, afterEach } from "@jest/globals";
import { LLMGatewayService } from "../src/services/llmGateway";
import { buildSixPromptsWithLLM, initializeSystemPrompt, getSystemPrompt } from "../src/prompts";

// Mock axios
jest.mock('axios');
const mockedAxios = require('axios');

describe("LLM Gateway Service", () => {
  let llmService: LLMGatewayService;
  const mockApiKey = "test-api-key";
  const mockBaseUrl = "https://api.test.com/v1";

  beforeEach(() => {
    // Reset environment variables
    process.env.LLM_GATEWAY_API_KEY = mockApiKey;
    process.env.LLM_GATEWAY_BASE_URL = mockBaseUrl;
    process.env.LLM_GATEWAY_MODEL = "gpt-4-turbo";
    
    llmService = new LLMGatewayService();
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete process.env.LLM_GATEWAY_API_KEY;
    delete process.env.LLM_GATEWAY_BASE_URL;
    delete process.env.LLM_GATEWAY_MODEL;
  });

  describe("constructor", () => {
    it("should initialize with environment variables", () => {
      expect(llmService).toBeDefined();
    });

    it("should throw error when API key is missing", () => {
      delete process.env.LLM_GATEWAY_API_KEY;
      expect(() => new LLMGatewayService()).toThrow("LLM Gateway API key is required");
    });
  });

  describe("generateResponse", () => {
    it("should generate a response successfully", async () => {
      const mockResponse = {
        data: {
          choices: [
            {
              message: {
                content: "Test response"
              }
            }
          ]
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      const result = await llmService.generateResponse("Test prompt");

      expect(result).toBe("Test response");
      expect(mockedAxios.post).toHaveBeenCalledWith(
        `${mockBaseUrl}/chat/completions`,
        expect.objectContaining({
          model: "gpt-4-turbo",
          messages: [{ role: "user", content: "Test prompt" }]
        }),
        expect.objectContaining({
          headers: {
            Authorization: `Bearer ${mockApiKey}`,
            "Content-Type": "application/json"
          }
        })
      );
    });

    it("should include system prompt when provided", async () => {
      const mockResponse = {
        data: {
          choices: [{ message: { content: "Test response" } }]
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      await llmService.generateResponse("Test prompt", "System prompt");

      expect(mockedAxios.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          messages: [
            { role: "system", content: "System prompt" },
            { role: "user", content: "Test prompt" }
          ]
        }),
        expect.any(Object)
      );
    });

    it("should handle API errors", async () => {
      const mockError = {
        response: {
          data: {
            error: {
              message: "API Error"
            }
          }
        }
      };

      mockedAxios.post.mockRejectedValue(mockError);

      await expect(llmService.generateResponse("Test prompt"))
        .rejects.toThrow("LLM Gateway API error: API Error");
    });
  });

  describe("generatePromptVariations", () => {
    it("should generate multiple prompt variations", async () => {
      const mockResponse = {
        data: {
          choices: [
            {
              message: {
                content: "Variation 1\nVariation 2\nVariation 3\nVariation 4\nVariation 5"
              }
            }
          ]
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      const variations = await llmService.generatePromptVariations("Base prompt", 5);

      expect(variations).toHaveLength(5);
      expect(variations).toEqual([
        "Variation 1",
        "Variation 2", 
        "Variation 3",
        "Variation 4",
        "Variation 5"
      ]);
    });

    it("should handle insufficient variations and generate more", async () => {
      const mockResponse1 = {
        data: {
          choices: [
            {
              message: {
                content: "Variation 1\nVariation 2"
              }
            }
          ]
        }
      };

      const mockResponse2 = {
        data: {
          choices: [
            {
              message: {
                content: "Variation 3\nVariation 4\nVariation 5"
              }
            }
          ]
        }
      };

      mockedAxios.post
        .mockResolvedValueOnce(mockResponse1)
        .mockResolvedValueOnce(mockResponse2);

      const variations = await llmService.generatePromptVariations("Base prompt", 5);

      expect(variations).toHaveLength(5);
      expect(mockedAxios.post).toHaveBeenCalledTimes(2);
    });
  });

  describe("generatePromptPack", () => {
    it("should generate prompt pack for subtle_motion", async () => {
      const mockBaseResponse = {
        data: {
          choices: [
            {
              message: {
                content: "Create subtle motion effects"
              }
            }
          ]
        }
      };

      const mockVariantsResponse = {
        data: {
          choices: [
            {
              message: {
                content: "Apply subtle yaw rotation\nAdd gentle zoom\nPan movement\nLighting adjustment\nShadow drift"
              }
            }
          ]
        }
      };

      mockedAxios.post
        .mockResolvedValueOnce(mockBaseResponse)
        .mockResolvedValueOnce(mockVariantsResponse);

      const result = await llmService.generatePromptPack('subtle_motion', "portrait", "minimalist");

      expect(result.basePrompt).toBe("Create subtle motion effects");
      expect(result.variantPrompts).toHaveLength(5);
      expect(result.variantPrompts[0]).toBe("Apply subtle yaw rotation");
    });
  });

  describe("testConnection", () => {
    it("should return true for successful connection", async () => {
      const mockResponse = {
        data: {
          choices: [{ message: { content: "Hello" } }]
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      const result = await llmService.testConnection();

      expect(result).toBe(true);
    });

    it("should return false for failed connection", async () => {
      mockedAxios.post.mockRejectedValue(new Error("Connection failed"));

      const result = await llmService.testConnection();

      expect(result).toBe(false);
    });
  });
});

describe("LLM Gateway Integration with Prompts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("buildSixPromptsWithLLM", () => {
    it("should fallback to static prompts when LLM Gateway is not available", async () => {
      // No API key set
      delete process.env.LLM_GATEWAY_API_KEY;

      const result = await buildSixPromptsWithLLM('subtle_motion', {
        subjectHint: "test"
      });

      expect(result.basePrompt).toContain("subtle motion effect");
      expect(result.variantPrompts).toHaveLength(5);
    });

    it("should use LLM Gateway when available", async () => {
      process.env.LLM_GATEWAY_API_KEY = "test-key";

      const mockResponse = {
        data: {
          choices: [
            {
              message: {
                content: "LLM Generated Base Prompt"
              }
            }
          ]
        }
      };

      const mockVariantsResponse = {
        data: {
          choices: [
            {
              message: {
                content: "LLM Variant 1\nLLM Variant 2\nLLM Variant 3\nLLM Variant 4\nLLM Variant 5"
              }
            }
          ]
        }
      };

      mockedAxios.post
        .mockResolvedValueOnce(mockResponse)
        .mockResolvedValueOnce(mockVariantsResponse);

      const result = await buildSixPromptsWithLLM('ascii_optimized', {
        subjectHint: "portrait"
      });

      expect(result.basePrompt).toBe("LLM Generated Base Prompt");
      expect(result.variantPrompts[0]).toBe("LLM Variant 1");
    });

    it("should fallback to static prompts on LLM Gateway error", async () => {
      process.env.LLM_GATEWAY_API_KEY = "test-key";

      mockedAxios.post.mockRejectedValue(new Error("API Error"));

      const result = await buildSixPromptsWithLLM('stylized_minimal');

      // Should fallback to static prompts
      expect(result.basePrompt).toContain("minimal stylized effects");
      expect(result.variantPrompts).toHaveLength(5);
    });
  });

  describe("initializeSystemPrompt", () => {
    it("should use default system prompt when no API key", async () => {
      delete process.env.LLM_GATEWAY_API_KEY;

      await initializeSystemPrompt();
      const systemPrompt = getSystemPrompt();

      expect(systemPrompt).toContain("expert image editor");
    });

    it("should generate system prompt with LLM Gateway", async () => {
      process.env.LLM_GATEWAY_API_KEY = "test-key";

      const mockResponse = {
        data: {
          choices: [
            {
              message: {
                content: "Generated system prompt for image editing"
              }
            }
          ]
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      await initializeSystemPrompt();
      const systemPrompt = getSystemPrompt();

      expect(systemPrompt).toBe("Generated system prompt for image editing");
    });

    it("should fallback to default on LLM Gateway error", async () => {
      process.env.LLM_GATEWAY_API_KEY = "test-key";

      mockedAxios.post.mockRejectedValue(new Error("API Error"));

      await initializeSystemPrompt();
      const systemPrompt = getSystemPrompt();

      expect(systemPrompt).toContain("expert image editor");
    });
  });
});
