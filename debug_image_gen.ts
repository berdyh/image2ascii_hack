#!/usr/bin/env tsx
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from "@google/generative-ai";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getLLMGateway } from "./src/services/llmGateway";

// Load environment variables
dotenv.config();

async function testLLMGatewayImageGeneration() {
  console.log('🔍 Testing LLM Gateway image generation...\n');
  
  try {
    const llmGateway = getLLMGateway();
    console.log('✅ LLM Gateway initialized');
    
    // Read the input image
    const imagePath = "/media/shoh/Shared/Downloads/angry_bird.jpeg";
    console.log(`📖 Reading image: ${imagePath}`);
    
    const imageBuffer = await readFile(imagePath);
    const base64Image = imageBuffer.toString('base64');
    console.log(`✅ Image loaded, size: ${imageBuffer.length} bytes`);
    
    // Test with simple prompts via LLM Gateway
    const testPrompts = [
      "Make the image slightly brighter",
      "Add a subtle warm filter to the image", 
      "Slightly increase the contrast"
    ];
    
    for (let i = 0; i < testPrompts.length; i++) {
      const prompt = testPrompts[i];
      console.log(`\n🧪 LLM Gateway Test ${i + 1}: "${prompt}"`);
      
      try {
        console.log('📤 Sending request via LLM Gateway...');
        
        const imageBuffer = await llmGateway.generateImage(base64Image, prompt, 12345 + i);
        
        // Save the generated image
        const outputPath = path.join('out', `llm_gateway_test_frame_${i + 1}.png`);
        await writeFile(outputPath, imageBuffer);
        
        console.log(`✅ Success! Generated image saved to: ${outputPath}`);
        console.log(`📏 Generated image size: ${imageBuffer.length} bytes`);
        
      } catch (error: any) {
        console.log('❌ LLM Gateway Error:', error.message);
        if (error.response) {
          console.log('📋 Response status:', error.response.status);
          console.log('📋 Response data:', JSON.stringify(error.response.data, null, 2));
        }
      }
    }
    
  } catch (error: any) {
    console.error('❌ LLM Gateway Fatal error:', error.message);
  }
}

async function testDirectGoogleAI() {
  console.log('\n🔍 Testing Direct Google AI image generation...\n');
  
  // Check environment variables
  const apiKey = process.env.GOOGLE_API_KEY;
  const modelId = process.env.GEMINI_IMAGE_MODEL || "gemini-2.0-flash-exp";
  
  if (!apiKey) {
    console.error('❌ GOOGLE_API_KEY not found in environment variables');
    return;
  }
  
  console.log(`✅ API Key found: ${apiKey.substring(0, 8)}...`);
  console.log(`📋 Model ID: ${modelId}`);
  
  try {
    // Initialize Google AI
    const genai = new GoogleGenerativeAI(apiKey);
    const model = genai.getGenerativeModel({ 
      model: modelId,
      systemInstruction: "You are an expert image editor that creates subtle variations of images while maintaining the subject's identity and composition."
    });
    
    console.log('✅ Model initialized successfully');
    
    // Read the input image
    const imagePath = "/media/shoh/Shared/Downloads/angry_bird.jpeg";
    console.log(`📖 Reading image: ${imagePath}`);
    
    const imageBuffer = await readFile(imagePath);
    const base64Image = imageBuffer.toString('base64');
    console.log(`✅ Image loaded, size: ${imageBuffer.length} bytes`);
    
    // Create image part for the API
    const baseImagePart = {
      inlineData: { 
        data: base64Image, 
        mimeType: "image/jpeg" // Changed from png to jpeg since the input is jpeg
      }
    };
    
    // Test with a simple, safe prompt
    const testPrompts = [
      "Make the image slightly brighter",
      "Add a subtle warm filter to the image",
      "Slightly increase the contrast",
      "Apply a very subtle sepia tone",
      "Make the background slightly blurred"
    ];
    
    for (let i = 0; i < testPrompts.length; i++) {
      const prompt = testPrompts[i];
      console.log(`\n🧪 Test ${i + 1}: "${prompt}"`);
      
      try {
        console.log('📤 Sending request to Google AI...');
        
        const result = await model.generateContent({
          contents: [{
            role: "user",
            parts: [
              baseImagePart,
              { text: prompt }
            ]
          }],
          generationConfig: {
            // @ts-expect-error: preview params may change
            seed: 12345 + i
          }
        });
        
        console.log('📥 Response received');
        console.log('📊 Full response:', JSON.stringify(result.response, null, 2));
        console.log('📊 Response structure:', JSON.stringify({
          candidates: result.response.candidates?.length || 0,
          finishReason: result.response.candidates?.[0]?.finishReason,
          safetyRatings: result.response.candidates?.[0]?.safetyRatings?.map(sr => ({
            category: sr.category,
            probability: sr.probability
          })),
          contentParts: result.response.candidates?.[0]?.content?.parts?.length || 0
        }, null, 2));
        
        // Check for safety blocking
        const candidate = result.response.candidates?.[0];
        if (!candidate) {
          console.log('❌ No candidate returned');
          continue;
        }
        
        if (candidate.finishReason === 'SAFETY') {
          console.log('🚫 Content blocked by safety filters');
          console.log('Safety ratings:', candidate.safetyRatings);
          continue;
        }
        
        if (candidate.finishReason === 'OTHER') {
          console.log('⚠️  Generation stopped for other reasons');
          continue;
        }
        
        // Look for image data
        const imagePart = candidate.content?.parts?.find(p => (p as any).inlineData);
        if (!imagePart || !(imagePart as any).inlineData?.data) {
          console.log('❌ No image data in response');
          console.log('Available parts:', candidate.content?.parts?.map(p => Object.keys(p)));
          continue;
        }
        
        // Save the generated image
        const imageData = (imagePart as any).inlineData.data as string;
        const outputPath = path.join('out', `test_frame_${i + 1}.png`);
        await writeFile(outputPath, Buffer.from(imageData, 'base64'));
        
        console.log(`✅ Success! Generated image saved to: ${outputPath}`);
        console.log(`📏 Generated image size: ${Buffer.from(imageData, 'base64').length} bytes`);
        
      } catch (error: any) {
        console.log('❌ Error:', error.message);
        if (error.response) {
          console.log('📋 Response status:', error.response.status);
          console.log('📋 Response data:', JSON.stringify(error.response.data, null, 2));
        }
      }
    }
    
  } catch (error: any) {
    console.error('❌ Fatal error:', error.message);
    if (error.response) {
      console.error('📋 Response status:', error.response.status);
      console.error('📋 Response data:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

// Run both tests
async function runAllTests() {
  console.log('🚀 Starting comprehensive image generation testing...\n');
  
  // Test LLM Gateway first
  await testLLMGatewayImageGeneration();
  
  console.log('\n' + '='.repeat(80) + '\n');
  
  // Test Direct Google AI
  await testDirectGoogleAI();
  
  console.log('\n🏁 All tests completed!');
}

runAllTests().catch(console.error);
