# Skill Routing Reference

Extended routing tables for the Blender Director.

## By Production Phase

| Phase | Lead Skill | Validators |
|-------|------------|------------|
| Reference analysis | blender-director + reference-image-match | reference-analysis-template |
| Detail pass | prop-artist / sculpting | asset-optimization |
| Performance | asset-optimization | export-pipeline |
| Delivery | export-pipeline | validation-checklist |

Other phases (blockout, UV, lookdev, camera, FX, scene layout) have no skill: do them inline with Blender MCP.

## Parallel vs Sequential

**Sequential (default):** Modeling → UV → Materials → Lookdev → Export

**Never parallel:**
- Export before validation
- Rigging before final topology locked
