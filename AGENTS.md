# Requirements Navigator

Use English for all project content. Keep the conversation in the user's language.

## Working agreement

- Maintain this product using its own live Navigator. Run `node src/cli.js help`, check `context` and `list`, and work on the `navigator` specification in this checkout. Use the revision-checked draft and apply workflow. Keep the viewer in the right pane and the conversation in chat.
- The owner approves design and navigation changes explicitly before implementation. Discussion, annotations, suggestions and unrelated tasks do not grant approval. Preserve approved text, layout and navigation in all other work.
- The feature tree is the main view. The selected feature appears on the right with a clickable path and full-width control. Requirements and linked behavior expand within the feature. The product is the root feature.
- Sketches are passive illustrations in the live specification. Keep them in `presentation/navigator/sketches.yaml`, with explicit bindings. Sketch work changes sketches only. Never build click-through mockups, separate demos or standalone review pages.
- Preserve the introduction, motivation, vision and use cases unless the owner explicitly requests editorial changes. Keep agent instructions out of the product description.
- Run `npm test` and `npm run check` for tool changes. Check the real viewer on narrow and wide layouts. Treat committing and publishing as separate actions.
