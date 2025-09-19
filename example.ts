#!/usr/bin/env tsx
/**
 * Example usage of the image2ascii-hack library
 * 
 * This script demonstrates how to use the prompt system
 * without actually calling the Gemini API.
 */

import { buildSixPrompts, seeds, getAllPrompts } from "./src/prompts";

async function main() {
  console.log("=== Image2ASCII Hack - Prompt System Demo ===\n");

  // Example 1: Basic usage with default settings
  console.log("1. Basic usage with subtle_motion pack:");
  const basicPrompts = buildSixPrompts();
  console.log(`Base prompt: ${basicPrompts.basePrompt}`);
  console.log("Variant prompts:");
  basicPrompts.variantPrompts.forEach((prompt, i) => {
    console.log(`  ${i + 1}. ${prompt}`);
  });
  console.log();

  // Example 2: ASCII optimized with subject hint
  console.log("2. ASCII optimized with subject hint:");
  const asciiPrompts = buildSixPrompts('ascii_optimized', {
    subjectHint: "portrait of a person"
  });
  console.log(`Base prompt: ${asciiPrompts.basePrompt}`);
  console.log("Variant prompts:");
  asciiPrompts.variantPrompts.forEach((prompt, i) => {
    console.log(`  ${i + 1}. ${prompt}`);
  });
  console.log();

  // Example 3: Stylized minimal with both hints
  console.log("3. Stylized minimal with subject and style hints:");
  const stylizedPrompts = buildSixPrompts('stylized_minimal', {
    subjectHint: "landscape scene",
    styleHint: "vintage aesthetic"
  });
  console.log(`Base prompt: ${stylizedPrompts.basePrompt}`);
  console.log("Variant prompts:");
  stylizedPrompts.variantPrompts.forEach((prompt, i) => {
    console.log(`  ${i + 1}. ${prompt}`);
  });
  console.log();

  // Example 4: Seed generation
  console.log("4. Seed generation:");
  const baseSeed = 12345;
  const seedList = seeds(baseSeed);
  console.log(`Base seed: ${baseSeed}`);
  console.log(`Generated seeds: [${seedList.join(', ')}]`);
  console.log();

  // Example 5: All prompts as flat array
  console.log("5. All prompts as flat array:");
  const allPrompts = getAllPrompts('subtle_motion', {
    subjectHint: "test image"
  });
  console.log(`Total prompts: ${allPrompts.length}`);
  allPrompts.forEach((prompt, i) => {
    console.log(`  ${i}. ${prompt}`);
  });
  console.log();

  console.log("=== Demo completed ===");
}

// Run the example
main().catch(console.error);
