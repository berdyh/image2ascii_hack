#!/usr/bin/env tsx
import dotenv from 'dotenv';
import { buildMovementPromptsWithAnalysis, buildSixPromptsWithLLMAndAnalysis } from './src/prompts';

// Load environment variables
dotenv.config();

async function testMovementPrompts() {
  console.log('🎬 Testing Movement-Based Prompt Generation\n');
  
  const imagePath = "/media/shoh/Shared/Downloads/angry_bird.jpeg";
  
  try {
    // Test basic image analysis + movement prompts
    console.log('📋 Testing Image Analysis + Movement Prompts...');
    const basicResult = await buildMovementPromptsWithAnalysis(imagePath, 'subtle_motion');
    
    console.log('🎯 Image Analysis:');
    console.log(`  Subject: ${basicResult.analysis.mainSubject}`);
    console.log(`  Pose: ${basicResult.analysis.pose}`);
    console.log(`  Environment: ${basicResult.analysis.environment}`);
    console.log(`  Description: ${basicResult.analysis.description.substring(0, 100)}...`);
    
    console.log('\n🎭 Suggested Movements:');
    basicResult.analysis.suggestedMovements.forEach((movement, i) => {
      console.log(`  ${i + 1}. ${movement}`);
    });
    
    console.log('\n📝 Generated Base Prompt:');
    console.log(`  ${basicResult.basePrompt}`);
    
    console.log('\n🎬 Generated Movement Prompts:');
    basicResult.variantPrompts.forEach((prompt, i) => {
      console.log(`  Frame ${i + 1}: ${prompt}`);
    });
    
    // Test LLM-enhanced prompts
    console.log('\n' + '='.repeat(80));
    console.log('🤖 Testing LLM-Enhanced Movement Prompts...\n');
    
    const enhancedResult = await buildSixPromptsWithLLMAndAnalysis(imagePath, 'subtle_motion');
    
    console.log('🚀 LLM-Enhanced Prompts:');
    enhancedResult.variantPrompts.forEach((prompt, i) => {
      console.log(`  Frame ${i + 1}: ${prompt}`);
    });
    
    // Test different pack types
    console.log('\n' + '='.repeat(80));
    console.log('🎨 Testing Different Pack Types...\n');
    
    const packTypes = ['ascii_optimized', 'stylized_minimal'] as const;
    
    for (const packType of packTypes) {
      console.log(`📦 ${packType.toUpperCase()} Pack:`);
      const packResult = await buildMovementPromptsWithAnalysis(imagePath, packType);
      
      packResult.variantPrompts.forEach((prompt, i) => {
        console.log(`  ${i + 1}. ${prompt}`);
      });
      console.log('');
    }
    
    console.log('✅ Movement prompt testing completed successfully!');
    
  } catch (error) {
    console.error('❌ Error testing movement prompts:', error);
  }
}

// Run the test
testMovementPrompts().catch(console.error);
