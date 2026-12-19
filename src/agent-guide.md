# Requirements Navigator

Run these commands from the product repository root. The CLI shares a local viewer and reading position across chats. A product ID is the filename without .yaml.

## Open or discuss

- For references to the current view, run `requirements-navigator context` first. Confirm the selected product and passage. The selection can change between requests.
- Use `requirements-navigator list` to find products and their files. Use `requirements-navigator start` to keep the current position, or `requirements-navigator open <id>` to open the root feature.
- Open the printed local URL in Codex's right pane, reusing an existing tab. If the pane is unavailable, share the URL. Keep the discussion in chat. An annotation identifies a passage or sketch to discuss.
- For a walkthrough, use `requirements-navigator open shop feature:cancellation view:decisions`. Compare the five cancellation cases in this fictional shop.
- Use `requirements-navigator focus <id> feature:<feature> [state:<state>] [action:<action>] [case:<case>] [view:<view>]` to change the reading position. Views are features, actions, decisions and states. You can also focus a requirement with feature:<feature> requirement:<id>, or use section:useCases or section:principles.

## Work in a local repository

- When asked to use this repository, run `requirements-navigator add .` here. An explicit local directory also works. Run `requirements-navigator repositories` to check availability. Adding a folder stores its path on this machine and leaves the product files in place.
- Each requirements/<id>.yaml is a separate product. Check the file path in the list. If the intended product is ambiguous, ask which to open. Never open a different product as a substitute.
- To start a specification, agree on the title and purpose. In the registered repository root run `requirements-navigator create <id> "Title" "Purpose"` and then `requirements-navigator start`. Choose a stable lowercase ID using letters, digits and hyphens.
- Use `requirements-navigator remove <directory>` only when asked to forget a registration. Remove the old path and add the new one if the repository moves.

## Update an agreed requirement

1. Read `requirements-navigator show <id>` for the source path, model and revision. Use the original YAML file as the basis for a unique temporary draft outside the product's tracked files. Preserve comments, IDs and unrelated edits.
2. Keep the product overview, role-based use cases and principles in the specification. Give a capability its own feature when it needs a separate explanation. Record actions, conditions and observable outcomes with that feature. Use the Navigator's own specification as a working example. Sketches live separately in presentation/<id>/sketches.yaml under the same project root. Attach them to the feature or state they illustrate. The root binding is `/`. Review passive sketches in the live viewer. Never create a separate demo or click-through mockup. Change layout or navigation only on explicit owner instruction.
3. Discuss unresolved product decisions before editing. Apply agreed changes with `requirements-navigator apply <id> <revision> <draft-file>`. On conflict read the latest source and merge intentionally. Never overwrite the original to bypass revision checks.
4. Run `requirements-navigator validate <id>`, focus the affected passage and tell the user what changed. Keep publishing and Git operations separate from editing.
