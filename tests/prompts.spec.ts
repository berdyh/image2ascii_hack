import { describe, it, expect } from "@jest/globals";
import { buildSixPrompts, seeds, getAllPrompts, PromptPack } from "../src/prompts";

describe("buildSixPrompts", () => {
  it("should generate five unique variant prompts distinct from the base prompt", () => {
    const prompts = buildSixPrompts();
    const { basePrompt, variantPrompts } = prompts;

    // Check that all prompts are unique
    const allPrompts = [basePrompt, ...variantPrompts];
    const uniquePrompts = new Set(allPrompts);
    expect(uniquePrompts.size).toBe(allPrompts.length);

    // Check that variant prompts are distinct from the base prompt
    variantPrompts.forEach(variant => {
      expect(variant).not.toBe(basePrompt);
    });

    // Check that we have exactly 5 variant prompts
    expect(variantPrompts).toHaveLength(5);
  });

  it("should generate unique prompts for different prompt packs", () => {
    const subtleMotion = buildSixPrompts('subtle_motion');
    const asciiOptimized = buildSixPrompts('ascii_optimized');
    const stylizedMinimal = buildSixPrompts('stylized_minimal');

    // Each pack should have different base prompts
    expect(subtleMotion.basePrompt).not.toBe(asciiOptimized.basePrompt);
    expect(asciiOptimized.basePrompt).not.toBe(stylizedMinimal.basePrompt);
    expect(stylizedMinimal.basePrompt).not.toBe(subtleMotion.basePrompt);

    // Each pack should have different variant prompts
    const allSubtlePrompts = [subtleMotion.basePrompt, ...subtleMotion.variantPrompts];
    const allAsciiPrompts = [asciiOptimized.basePrompt, ...asciiOptimized.variantPrompts];
    const allStylizedPrompts = [stylizedMinimal.basePrompt, ...stylizedMinimal.variantPrompts];

    // No overlap between different packs
    allSubtlePrompts.forEach(prompt => {
      expect(allAsciiPrompts).not.toContain(prompt);
      expect(allStylizedPrompts).not.toContain(prompt);
    });
  });

  it("should incorporate subject and style hints when provided", () => {
    const withoutHints = buildSixPrompts('subtle_motion');
    const withHints = buildSixPrompts('subtle_motion', {
      subjectHint: "portrait of a person",
      styleHint: "minimalist"
    });

    // Prompts with hints should be different and longer
    expect(withHints.basePrompt).not.toBe(withoutHints.basePrompt);
    expect(withHints.basePrompt.length).toBeGreaterThan(withoutHints.basePrompt.length);
    
    // Should contain the hints
    expect(withHints.basePrompt).toContain("portrait of a person");
    expect(withHints.basePrompt).toContain("minimalist");

    // Variant prompts should also contain subject hint
    withHints.variantPrompts.forEach(variant => {
      expect(variant).toContain("portrait of a person");
    });
  });

  it("should handle partial config options", () => {
    const withSubjectOnly = buildSixPrompts('ascii_optimized', {
      subjectHint: "landscape"
    });

    const withStyleOnly = buildSixPrompts('ascii_optimized', {
      styleHint: "vintage"
    });

    expect(withSubjectOnly.basePrompt).toContain("landscape");
    expect(withStyleOnly.basePrompt).toContain("vintage");
  });
});

describe("seeds", () => {
  it("should generate 6 consecutive seeds starting from base seed", () => {
    const baseSeed = 12345;
    const seedList = seeds(baseSeed);

    expect(seedList).toHaveLength(6);
    expect(seedList[0]).toBe(baseSeed);
    expect(seedList[1]).toBe(baseSeed + 1);
    expect(seedList[2]).toBe(baseSeed + 2);
    expect(seedList[3]).toBe(baseSeed + 3);
    expect(seedList[4]).toBe(baseSeed + 4);
    expect(seedList[5]).toBe(baseSeed + 5);
  });

  it("should generate different seeds for different base seeds", () => {
    const seeds1 = seeds(100);
    const seeds2 = seeds(200);

    expect(seeds1).not.toEqual(seeds2);
    expect(seeds1[0]).toBe(100);
    expect(seeds2[0]).toBe(200);
  });

  it("should handle negative base seeds", () => {
    const negativeSeeds = seeds(-10);
    
    expect(negativeSeeds).toHaveLength(6);
    expect(negativeSeeds[0]).toBe(-10);
    expect(negativeSeeds[5]).toBe(-5);
  });
});

describe("getAllPrompts", () => {
  it("should return all prompts as a flat array", () => {
    const allPrompts = getAllPrompts('subtle_motion');
    const { basePrompt, variantPrompts } = buildSixPrompts('subtle_motion');

    expect(allPrompts).toHaveLength(6);
    expect(allPrompts[0]).toBe(basePrompt);
    expect(allPrompts.slice(1)).toEqual(variantPrompts);
  });

  it("should work with config options", () => {
    const allPrompts = getAllPrompts('ascii_optimized', {
      subjectHint: "test subject"
    });

    expect(allPrompts).toHaveLength(6);
    allPrompts.forEach(prompt => {
      expect(prompt).toContain("test subject");
    });
  });
});

describe("prompt pack validation", () => {
  it("should have consistent structure across all prompt packs", () => {
    const packs: PromptPack[] = ['subtle_motion', 'ascii_optimized', 'stylized_minimal'];
    
    packs.forEach(pack => {
      const result = buildSixPrompts(pack);
      
      // Each pack should have exactly 5 variants
      expect(result.variantPrompts).toHaveLength(5);
      
      // Base prompt should not be empty
      expect(result.basePrompt.length).toBeGreaterThan(0);
      
      // All variant prompts should not be empty
      result.variantPrompts.forEach(variant => {
        expect(variant.length).toBeGreaterThan(0);
      });
    });
  });
});
