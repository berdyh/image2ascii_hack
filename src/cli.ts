#!/usr/bin/env tsx
import dotenv from 'dotenv';
import { parseArgs } from "node:util";
import { genFrames } from "./tools/genFrames";
import { DEFAULT_PROMPT_CONFIG, PromptPack, initializeSystemPrompt, buildSixPromptsWithLLM } from "./prompts";
import { getLLMGateway } from "./services/llmGateway";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";

// Load environment variables from .env file
dotenv.config();

const execAsync = promisify(exec);

/**
 * Convert an image to ASCII art using ascii-image-converter
 */
async function convertImageToAscii(imagePath: string): Promise<string> {
  try {
    // Try with dimensions flag using comma-separated format and colored output
    const { stdout } = await execAsync(`ascii-image-converter "${imagePath}" --dimensions 80,40 -C`);
    return stdout;
  } catch (error) {
    console.error('Failed to convert image to ASCII:', error);
    
    // Try a simpler approach with colors
    try {
      const { stdout } = await execAsync(`ascii-image-converter "${imagePath}" -C`);
      return stdout;
    } catch (fallbackError) {
      console.error('Fallback ASCII conversion also failed:', fallbackError);
      return `ASCII conversion failed for ${imagePath}
Errors encountered:
1. ${error}
2. ${fallbackError}

Please ensure ascii-image-converter is properly installed:
npm install -g ascii-image-converter

Or try installing it via other methods:
- Go: go install github.com/TheZoraiz/ascii-image-converter@latest
- Homebrew: brew install TheZoraiz/tap/ascii-image-converter`;
    }
  }
}

interface CliOptions {
  input: string;
  output: string;
  promptPack: PromptPack;
  subject?: string;
  style?: string;
  seed: number;
  width?: number;
  height?: number;
  gif: boolean;
  ascii: boolean;
  help: boolean;
  useLLM: boolean;
  testLLM: boolean;
}

const DEFAULT_OPTIONS: CliOptions = {
  input: "",
  output: "out",
  promptPack: DEFAULT_PROMPT_CONFIG.pack,
  subject: undefined,
  style: undefined,
  seed: parseInt(process.env.DEFAULT_SEED || '12345', 10),
  width: undefined,
  height: undefined,
  gif: false,
  ascii: false,
  help: false,
  useLLM: process.env.LLM_GATEWAY_API_KEY ? true : false,
  testLLM: false
};

function parseCliArgs(): CliOptions {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      input: { type: "string", short: "i" },
      output: { type: "string", short: "o" },
      "prompt-pack": { type: "string" },
      subject: { type: "string" },
      style: { type: "string" },
      seed: { type: "string" },
      width: { type: "string" },
      height: { type: "string" },
      gif: { type: "boolean" },
      ascii: { type: "boolean" },
      "use-llm": { type: "boolean" },
      "test-llm": { type: "boolean" },
      help: { type: "boolean", short: "h" }
    },
    allowPositionals: true
  });

  // Validate prompt-pack
  const validPromptPacks: PromptPack[] = ['subtle_motion', 'ascii_optimized', 'stylized_minimal'];
  const promptPack = values["prompt-pack"] as PromptPack;
  if (promptPack && !validPromptPacks.includes(promptPack)) {
    console.error(`Invalid prompt-pack: ${promptPack}. Must be one of: ${validPromptPacks.join(', ')}`);
    process.exit(1);
  }

  return {
    input: values.input || positionals[0] || DEFAULT_OPTIONS.input,
    output: values.output || DEFAULT_OPTIONS.output,
    promptPack: promptPack || DEFAULT_OPTIONS.promptPack,
    subject: values.subject,
    style: values.style,
    seed: values.seed ? parseInt(values.seed, 10) : DEFAULT_OPTIONS.seed,
    width: values.width ? parseInt(values.width, 10) : undefined,
    height: values.height ? parseInt(values.height, 10) : undefined,
    gif: values.gif || DEFAULT_OPTIONS.gif,
    ascii: values.ascii || DEFAULT_OPTIONS.ascii,
    help: values.help || DEFAULT_OPTIONS.help,
    useLLM: values["use-llm"] !== undefined ? values["use-llm"] : DEFAULT_OPTIONS.useLLM,
    testLLM: values["test-llm"] || DEFAULT_OPTIONS.testLLM
  };
}

function printHelp() {
  console.log(`
Usage: npx tsx src/cli.ts [options] <input-image>

Options:
  -i, --input <path>           Input image path (required)
  -o, --output <dir>           Output directory (default: out)
  --prompt-pack <pack>         Prompt pack: subtle_motion, ascii_optimized, stylized_minimal (default: subtle_motion)
  --subject "<hint>"           Optional subject hint for prompts
  --style "<hint>"             Optional style hint for prompts
  --seed <number>              Base seed for deterministic generation (default: 12345)
  --width <number>             Override image width
  --height <number>            Override image height
  --gif                        Generate ASCII GIF output
  --ascii                      Show ASCII art in terminal (auto-enabled if frame generation fails)
  --use-llm                    Use LLM Gateway for dynamic prompt generation
  --test-llm                   Test LLM Gateway connection
  -h, --help                   Show this help message

Examples:
  npx tsx src/cli.ts --input photo.jpg --prompt-pack ascii_optimized --subject "portrait"
  npx tsx src/cli.ts -i image.png --subject "landscape" --style "minimalist" --ascii --gif
  npx tsx src/cli.ts --input photo.jpg --use-llm --test-llm
  npx tsx src/cli.ts --input photo.jpg --use-llm --prompt-pack subtle_motion
`);
}

async function generateReport(prompts: any, outputDir: string) {
  const report = {
    timestamp: new Date().toISOString(),
    config: {
      promptPack: prompts.promptPack,
      subjectHint: prompts.subjectHint,
      styleHint: prompts.styleHint,
      baseSeed: prompts.baseSeed
    },
    prompts: {
      base: prompts.basePrompt,
      variants: prompts.variantPrompts.map((prompt: string, index: number) => ({
        id: index + 1,
        prompt,
        seed: prompts.seedList[index + 1]
      }))
    },
    seeds: prompts.seedList
  };

  const reportPath = path.join(outputDir, "report.json");
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  console.log(`Report generated: ${reportPath}`);
}

async function main() {
  const options = parseCliArgs();

  if (options.help) {
    printHelp();
    return;
  }

  // Test LLM Gateway connection if requested
  if (options.testLLM) {
    console.log("Testing LLM Gateway connection...");
    try {
      const llmGateway = getLLMGateway();
      const isConnected = await llmGateway.testConnection();
      if (isConnected) {
        console.log("✅ LLM Gateway connection successful!");
        console.log(`Model: ${process.env.LLM_GATEWAY_MODEL || 'gpt-4-turbo'}`);
        console.log(`Base URL: ${process.env.LLM_GATEWAY_BASE_URL || 'https://api.llmgateway.io/v1'}`);
      } else {
        console.log("❌ LLM Gateway connection failed!");
        process.exit(1);
      }
    } catch (error) {
      console.error("❌ LLM Gateway test failed:", error);
      process.exit(1);
    }
    return;
  }

  if (!options.input) {
    console.error("Error: Input image is required. Use --input <path> or provide as positional argument.");
    printHelp();
    process.exit(1);
  }

  // Initialize system prompt if using LLM Gateway
  if (options.useLLM) {
    console.log("Initializing LLM Gateway...");
    await initializeSystemPrompt();
  }

  try {
    console.log("Starting frame generation...");
    console.log(`Input: ${options.input}`);
    console.log(`Output: ${options.output}`);
    console.log(`Prompt pack: ${options.promptPack}`);
    console.log(`Subject hint: ${options.subject || 'none'}`);
    console.log(`Style hint: ${options.style || 'none'}`);
    console.log(`Base seed: ${options.seed}`);
    console.log(`Using LLM Gateway: ${options.useLLM ? 'Yes' : 'No'}`);

    // Create output directory structure
    const framesDir = path.join(options.output, "frames", "raw");
    await import("node:fs/promises").then(fs => fs.mkdir(framesDir, { recursive: true }));

    // Generate frames
    const result = await genFrames({
      baseImagePath: options.input,
      outDir: framesDir,
      promptPack: options.promptPack,
      subjectHint: options.subject,
      styleHint: options.style,
      baseSeed: options.seed,
      useLLM: options.useLLM,
      width: options.width,
      height: options.height
    });

    console.log(`Generated ${result.framePaths.length} frames`);

    // Generate report
    await generateReport(result.prompts, options.output);

    // Show ASCII art if requested or if frame generation failed
    if (options.ascii || result.framePaths.length <= 1) {
      console.log("\n" + "=".repeat(50));
      console.log("ASCII ART OUTPUT");
      console.log("=".repeat(50));
      
      // Show original image as ASCII
      console.log("\nOriginal Image:");
      const asciiArt = await convertImageToAscii(options.input);
      console.log(asciiArt);
      
      // Show generated frames as ASCII if any were created
      if (result.framePaths.length > 1) {
        for (let i = 1; i < result.framePaths.length; i++) {
          const framePath = result.framePaths[i];
          if (framePath) {
            console.log(`\nFrame ${i}:`);
            const frameAscii = await convertImageToAscii(framePath);
            console.log(frameAscii);
          }
        }
      } else {
        console.log("\n⚠️  No additional frames were generated (likely due to content policy restrictions)");
        console.log("   The original image is shown above as ASCII art.");
      }
      
      console.log("\n" + "=".repeat(50));
    }

    if (options.gif) {
      console.log("GIF generation not yet implemented");
    }

    console.log("Frame generation completed successfully!");

  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

// Run the CLI
main();
