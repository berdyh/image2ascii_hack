// src/tools/genFrames.ts
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildSixPrompts, buildSixPromptsWithLLM, buildSixPromptsWithLLMAndAnalysis, seeds, getSystemPrompt, PromptPack } from "../prompts";
import { getLLMGateway } from "../services/llmGateway";

type Variant = { id: number; instruction: string; seed: number };

export async function genFrames({
  baseImagePath,           // local path to original image (download beforehand if URL)
  outDir,                  // e.g. out/<jobId>/frames/raw
  promptPack,              // prompt pack type
  subjectHint,             // optional subject hint
  styleHint,               // optional style hint
  baseSeed,                // base seed for deterministic generation
  useLLM,                  // use LLM Gateway for prompt generation
  width, height            // lock dimensions if you want
}: {
  baseImagePath: string;
  outDir: string;
  promptPack: PromptPack;
  subjectHint?: string;
  styleHint?: string;
  baseSeed: number;
  useLLM?: boolean;
  width?: number; height?: number;
}) {
  // Try LLM Gateway first, fallback to direct Google API if Google provider not available
  const llmGateway = getLLMGateway();
  // LLM Gateway doesn't support image generation, use direct Google API
  let useLLMGatewayForImages = false;
  
  console.log('Using direct Google API for image generation (LLM Gateway does not support image generation)');

  // Setup direct Google API as fallback
  let googleModel: any = null;
  if (!useLLMGatewayForImages) {
    const apiKey = process.env.GOOGLE_API_KEY!;
    const modelId = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image-preview";
    const genai = new GoogleGenerativeAI(apiKey);
    googleModel = genai.getGenerativeModel({ 
      model: modelId,
      systemInstruction: getSystemPrompt()
    });
  }

  // Generate prompts and seeds using image analysis
  console.log('🎭 Generating movement-based prompts...');
  const promptResult = useLLM 
    ? await buildSixPromptsWithLLMAndAnalysis(baseImagePath, promptPack, { subjectHint, styleHint })
    : await (async () => {
        // For non-LLM mode, still use image analysis but without LLM enhancement
        const { buildMovementPromptsWithAnalysis } = await import("../prompts");
        return buildMovementPromptsWithAnalysis(baseImagePath, promptPack, { subjectHint, styleHint });
      })();
  
  const { basePrompt, variantPrompts, analysis } = promptResult;
  const seedList = seeds(baseSeed);

  console.log('🎯 Image analysis results:', {
    subject: analysis.mainSubject,
    environment: analysis.environment,
    movements: analysis.suggestedMovements.length
  });

  // frame_00 = original (copy)
  const originalBuf = await import("node:fs/promises").then(fs => fs.readFile(baseImagePath));
  await writeFile(path.join(outDir, "frame_00.png"), originalBuf);

  const baseImageBase64 = originalBuf.toString("base64");

  // Generate 5 edited frames using either LLM Gateway or direct Google API
  const tasks = variantPrompts.map(async (variantPrompt, index) => {
    const v: Variant = {
      id: index + 1,
      instruction: variantPrompt,
      seed: seedList[index + 1] // Use seed+1, seed+2, etc. (frame_00 uses original)
    };

    const prompt = `${basePrompt}. Apply ONLY this subtle change: ${v.instruction}. Keep subject identity and composition consistent.`;
    
    try {
      let imageBuffer: Buffer;
      
      if (useLLMGatewayForImages) {
        // Try LLM Gateway first
        try {
          imageBuffer = await llmGateway.generateImage(baseImageBase64, prompt, v.seed);
        } catch (error: any) {
          // If LLM Gateway fails with any image generation issues, fallback to direct API
          if (error.message.includes("Provider") || 
              error.message.includes("not found") || 
              error.message.includes("model") ||
              error.message.includes("image data") ||
              error.message.includes("image generation")) {
            console.warn(`LLM Gateway error (${error.message}), falling back to direct Google API for frame_${v.id.toString().padStart(2, "0")}`);
            useLLMGatewayForImages = false; // Disable for future frames
            
            // Setup direct Google API
            const apiKey = process.env.GOOGLE_API_KEY!;
            const modelId = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image-preview";
            const genai = new GoogleGenerativeAI(apiKey);
            const googleModel = genai.getGenerativeModel({ 
              model: modelId,
              systemInstruction: getSystemPrompt()
            });
            
            // Use direct Google API
            const baseImagePart = {
              inlineData: { data: baseImageBase64, mimeType: "image/png" }
            };
            
            const res = await googleModel.generateContent({
              contents: [{ role: "user", parts: [baseImagePart, { text: prompt }] }],
              generationConfig: {
                // @ts-expect-error: preview params may change
                seed: v.seed
              }
            });

            const candidate = res.response.candidates?.[0];
            if (!candidate) {
              throw new Error(`No candidate returned for frame_${v.id.toString().padStart(2, "0")}`);
            }

            if (candidate.finishReason === 'SAFETY') {
              throw new Error(`Frame_${v.id.toString().padStart(2, "0")} blocked by safety filters`);
            }

            const imgPart = candidate.content?.parts?.find(p => (p as any).inlineData);
            if (!imgPart || !(imgPart as any).inlineData?.data) {
              throw new Error(`No image bytes returned for frame_${v.id.toString().padStart(2, "0")}`);
            }
            
            const b64 = (imgPart as any).inlineData.data as string;
            imageBuffer = Buffer.from(b64, "base64");
          } else {
            throw error; // Re-throw if it's a different error
          }
        }
      } else {
        // Use direct Google API
        const baseImagePart = {
          inlineData: { data: baseImageBase64, mimeType: "image/png" }
        };
        
        const res = await googleModel.generateContent({
          contents: [{ role: "user", parts: [baseImagePart, { text: prompt }] }],
          generationConfig: {
            // @ts-expect-error: preview params may change
            seed: v.seed
          }
        });

        const candidate = res.response.candidates?.[0];
        if (!candidate) {
          throw new Error(`No candidate returned for frame_${v.id.toString().padStart(2, "0")}`);
        }

        if (candidate.finishReason === 'SAFETY') {
          throw new Error(`Frame_${v.id.toString().padStart(2, "0")} blocked by safety filters`);
        }

        const imgPart = candidate.content?.parts?.find(p => (p as any).inlineData);
        if (!imgPart || !(imgPart as any).inlineData?.data) {
          throw new Error(`No image bytes returned for frame_${v.id.toString().padStart(2, "0")}`);
        }
        
        const b64 = (imgPart as any).inlineData.data as string;
        imageBuffer = Buffer.from(b64, "base64");
      }
      
      const fp = path.join(outDir, `frame_${v.id.toString().padStart(2, "0")}.png`);
      await writeFile(fp, imageBuffer);
      return fp;
    } catch (error: any) {
      console.error(`Failed to generate frame_${v.id.toString().padStart(2, "0")}:`, error.message);
      throw new Error(`Failed to generate frame_${v.id.toString().padStart(2, "0")}: ${error.message}`);
    }
  });

  // Use Promise.allSettled to continue even if some frames fail
  const results = await Promise.allSettled(tasks);
  const paths: string[] = [];
  const errors: string[] = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      paths.push(result.value);
    } else {
      errors.push(`Frame ${index + 1}: ${result.reason.message}`);
      console.error(`Failed to generate frame ${index + 1}:`, result.reason.message);
    }
  });

  if (errors.length > 0) {
    console.warn(`Generated ${paths.length} frames successfully, ${errors.length} failed:`);
    errors.forEach(error => console.warn(`  - ${error}`));
  }
  
  // Return frame paths and prompt data for report generation
  return {
    framePaths: [path.join(outDir, "frame_00.png"), ...paths],
    prompts: {
      basePrompt,
      variantPrompts,
      seedList,
      promptPack,
      subjectHint,
      styleHint,
      baseSeed,
      analysis: analysis || undefined
    }
  };
}
