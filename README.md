# Image2ASCII Hack

Generate ASCII art from images with AI-powered frame variations using Gemini 2.5 Flash Image.

## Features

- **AI-powered frame generation**: Uses Gemini 2.5 Flash Image to create subtle variations of input images
- **Dynamic prompt generation**: AI-generated contextual prompts that analyze and work with actual image content via LLM Gateway
- **Multiple prompt packs**: Choose from `subtle_motion`, `ascii_optimized`, or `stylized_minimal`
- **Deterministic generation**: Uses seeds for reproducible results
- **ASCII conversion**: Converts generated frames to ASCII art
- **GIF output**: Creates animated ASCII GIFs
- **Comprehensive reporting**: Generates detailed reports with all prompts and seeds used
- **Environment-based configuration**: Secure API key management with `.env` files

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up environment variables:
   ```bash
   # Copy the example environment file
   cp .env.example .env
   
   # Edit .env with your API keys
   nano .env
   ```

   Required environment variables:
   ```bash
   # Google AI API Configuration (Required for image generation)
   GOOGLE_API_KEY=your_google_api_key_here
   GEMINI_IMAGE_MODEL=gemini-2.5-flash-image-preview
   
   # LLM Gateway Configuration (Required for prompt generation)
   LLM_GATEWAY_API_KEY=your_llm_gateway_api_key_here
   LLM_GATEWAY_BASE_URL=https://api.llmgateway.io/v1
   LLM_GATEWAY_MODEL=openai/gpt-5
   
   # Application Configuration
   DEFAULT_SEED=12345
   DEFAULT_PROMPT_PACK=subtle_motion
   ```

## Usage

### Basic Usage

```bash
npx tsx src/cli.ts --input photo.jpg
```

### Advanced Usage

```bash
npx tsx src/cli.ts \
  --input photo.jpg \
  --prompt-pack ascii_optimized \
  --subject "portrait of a person" \
  --style "minimalist" \
  --seed 12345 \
  --ascii \
  --gif
```

### Command Line Options

- `-i, --input <path>`: Input image path (required)
- `-o, --output <dir>`: Output directory (default: out)
- `--prompt-pack <pack>`: Prompt pack (`subtle_motion`, `ascii_optimized`, `stylized_minimal`)
- `--subject "<hint>"`: Optional subject hint for prompts
- `--style "<hint>"`: Optional style hint for prompts
- `--seed <number>`: Base seed for deterministic generation (default: 12345)
- `--width <number>`: Override image width
- `--height <number>`: Override image height
- `--gif`: Generate ASCII GIF output
- `--ascii`: Generate ASCII text frames
- `--use-llm`: Use LLM Gateway for dynamic prompt generation
- `--test-llm`: Test LLM Gateway connection
- `-h, --help`: Show help message

## LLM Gateway Integration

The project uses a hybrid approach: LLM Gateway for intelligent prompt generation and Google's Gemini API for image generation. This provides the best of both worlds - sophisticated AI-generated prompts that understand image content and high-quality image processing.

### Supported Models

- **GPT-5**: Latest model with advanced reasoning capabilities
- **GPT-4 Turbo**: Advanced reasoning and high-quality outputs
- **Claude 3 Opus**: Excellent for creative tasks and nuanced understanding
- **Gemini 1.5 Pro**: Strong performance with long context length

### Usage

```bash
# Test LLM Gateway connection
npx tsx src/cli.ts --test-llm

# Generate frames with AI-powered prompts and Gemini image generation
npx tsx src/cli.ts --input photo.jpg --use-llm --prompt-pack subtle_motion

# Combine with subject and style hints
npx tsx src/cli.ts --input photo.jpg --use-llm --subject "portrait" --style "minimalist"
```

### Configuration

Set your LLM Gateway API key in the `.env` file:

```bash
LLM_GATEWAY_API_KEY=your_api_key_here
LLM_GATEWAY_MODEL=openai/gpt-5  # or openai/gpt-4-turbo, anthropic/claude-3-opus, google/gemini-1.5-pro
```

The system uses LLM Gateway for prompt generation and Google's Gemini API for image generation. Make sure both API keys are valid and the services are accessible.

## Prompt Packs

### subtle_motion
Creates subtle motion effects with gentle movement variations:
- Yaw rotations (±5°)
- Zoom effects (+3%)
- Pan movements (+3% right)
- Lighting adjustments (warm→neutral)

### ascii_optimized
Optimizes images for ASCII art conversion:
- Increased contrast (15%)
- Edge sharpening
- Brightness adjustments
- Saturation boosts
- Edge enhancement

### stylized_minimal
Applies minimal stylized effects:
- Subtle shadow drift
- Color temperature shifts
- Texture variations
- Depth of field adjustments
- Artistic filter effects

## Output Structure

```
out/
├── frames/
│   └── raw/
│       ├── frame_00.png  # Original image
│       ├── frame_01.png  # First variation
│       ├── frame_02.png  # Second variation
│       └── ...
├── report.json           # Generation report
└── ascii.gif            # ASCII GIF (if --gif specified)
```

## Report Format

The `report.json` file contains:
- Timestamp and configuration
- All prompts used (base + variants)
- Seeds for each frame
- Generation metadata

## Testing

Run the test suite:

```bash
npm test
```

Tests verify:
- Prompt uniqueness across variants
- Seed generation correctness
- Prompt pack consistency
- Configuration handling
- LLM Gateway integration and fallback behavior
- Environment variable loading

## Compliance Note

Gemini 2.5 Flash Image adds **SynthID** watermarking to generated/edited images. This is a security feature to identify AI-generated content.

## License

MIT
