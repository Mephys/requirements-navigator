# Requirements Navigator

The local viewer and agent interface share a YAML product model and a reading position.

## What a reader can do

Start with a product purpose and a few features. Open a feature to read its description. As the specification grows, explore the actions, decisions and states that describe the same feature. The wireframe follows the reader’s selection. A product without a user interface remains navigable.

## One product, four views

Keep the product description in YAML. Give each feature, state, action and case a stable identifier so an agent can refer to it even after a title changes. A feature can begin with just a title and description. Its child features, individual requirements and behavioral details can be added independently.

| View | What the reader explores | Where the information comes from |
| --- | --- | --- |
| Feature tree | What can I do with this product? | Features, their descriptions and their parent relationships |
| Action tree | What can I do in this situation? | Actions defined for the feature or selected state, including nested choices |
| Decision tree | What determines the outcome? | Cases for the selected action or event, grouped by the conditions that distinguish them |
| State graph | What changes or stays the same? | Named states and the transitions explicitly described by those cases |

Describe an outcome once. A case records a trigger, any relevant condition and an observable result. A trigger can refer to a user action or describe an external event. When a state transition matters, the case also identifies the subject and its states before and after the event. An explicit return to the same state produces a loop. A case without state information makes no claim about a transition.

The decision tree and state graph read the same cases. A feature can list actions before their outcomes are known. Reusable interaction concepts and design references can be linked by ID. For example, several features can refer to a single explanation of the hand menu while offering different actions.

## Navigation and presentation

The Navigator keeps one reading position for the product, feature path and any selected state, action or case. The visible view is a separate choice. Switching views preserves the reading position. Inspecting an action shows its possible results and leaves the product state under inspection unchanged.

Each view reads the same position and product data. Selecting a graph node updates the position once. Views do not send updates to one another. The description follows the selected item. A wireframe is chosen by feature and state, independently of the visible graph.

Store sketch references and their mapping to feature or state IDs alongside the presentation assets. A single sketch can serve several states. Use passive HTML and CSS in the Navigator’s dark theme. Annotations identify the element and its requirement without triggering navigation or product behavior. On narrow screens the graph sits below the sketch. On wide screens they can appear side by side.

### Example for review

| Reader action | Navigator response | Sketch |
| --- | --- | --- |
| Open Settings, currently described in one sentence | Show the feature and its description | None required |
| Inspect “No message selected” under Messages | Show the selected state and its description | Message list and empty reading pane |
| Inspect “Message selected” | Update the description and available actions | Message list and sample content on the right |
| Switch to Actions and inspect “Select another message” | Show the outcome. The state graph represents it as a loop on “Message selected”. | Keep the same sketch |
| Annotate the reading pane | Identify the related requirement for the agent and preserve the reading position | Keep the same sketch |

## Project boundaries

The Navigator keeps its own specification at the repository root. The fictional shop has a separate project root under examples/online-shop. Registered local repositories use the same directory layout. The Navigator stores their paths in the ignored .local/repositories.yaml file. The store resolves the source path for each annotation and checks identifiers across all available repositories.

| Responsibility | Location relative to the project root |
| --- | --- |
| Product requirements | `requirements/<product>.yaml` |
| Optional sketches, annotation targets and display mappings | `presentation/<product>/` |
| Read YAML, check references and derive the four views | `src/model/` |
| Manage the reading position and revision-checked updates | `src/application/` |
| Serve the viewer locally and provide a chat-independent agent interface | `src/server.js` and `src/cli.js` |
| Render descriptions, graphs and sketches and handle annotations | `src/web/` |

Use a small local Node.js service and a browser viewer. The command line and viewer share the same model and selection logic. An agent can read context, focus a requirement and submit a revision-checked YAML change without depending on a particular chat. Store the last reading position separately from product files. The future requirements agent’s reasoning and delegation policies are outside this viewer.

## Navigation decisions

The feature tree remains available independently of the reading area. Each reader can expand or collapse a branch without publishing a new selection. Expansion is local to the browser tab and keyed by product and full branch path. Selecting a name updates the shared position. The outline only contains features. The right pane shows the selected feature. Its path links to each ancestor. Full width temporarily hides the tree without changing the shared position.

Reference chapters and individual passages use a text layout. The product is the root feature. Its introduction, illustrations, use cases and principles are read together. Feature pages add only the views supported by the current data. A direct link that names an unavailable view opens the reading view. If a feature moves, the reader can still follow an old link by its stable feature ID.

Validate the structure and the references that authors actually supply. A missing optional section is valid. A reference to a nonexistent item needs correction. Whether a feature has enough detail to implement is a requirements review decision.

Entering a feature clears the previous detail selection. The feature overview can have its own sketch. No selected state in the Navigator is distinct from the explicitly modeled state “No message selected”.

The root, a feature or an explicitly inspected state selects its sketches by address. Presentation bindings accept a single name or an ordered list of distinct names. Several states can point to the same sketch. If there is no matching binding, the reading area uses the space without a notice, placeholder or inherited sketch. In a mail reader, retaining the previous sketch left a message visible beside the description of an empty pane.

Requirements and Behavior expand in the reading pane. The graphs use a shared selection. One case ID connects a decision to its transition, and its action determines which outcomes to show. The viewer renders only the graphs supported by the current data. The product specification and its passive illustrations are reviewed inside the running Navigator.
