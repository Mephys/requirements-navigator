# Requirements Navigator

Run commands from the repository root.

## Start

Use Node.js 20 or newer. On Windows, double-click `Start.cmd` to install the local dependency if needed and open the viewer. For the Codex right pane, start the service and open [the local viewer](http://127.0.0.1:43131/).

```sh
npm ci --ignore-scripts
npm start
```

The service listens on the loopback interface and can be reused across sessions. To run it in the foreground instead, use `node src/server.js` when the port is free.

## Review a feature

The [three layout sketches](presentation/navigator/review/index.html) are a separate HTML and CSS review document. Open the file directly in a browser. Use the top strip to compare Overview, Feature and Behavior. The illustrated product controls are passive. The current viewer still uses its existing navigation.

The overview introduces the problem and vision. In **Product principles**, read the first entries for definitions and examples of use cases, principles, features, actions, cases, transitions and sketches. **Explore the product → Read product descriptions** covers sketches in context.

Start at **Overview** for the purpose, main capabilities, use cases and product principles. On a small screen, use **Feature tree** above the text. On a wide screen the tree stays on the left. An arrow changes which branches are visible. A name selects the feature. You can collapse the current branch and keep reading the same passage.

The feature page shows the descriptions of the immediate subfeatures and the full text of its requirements. Select a requirement heading to focus that passage for discussion. Only views supported by the selected feature and state appear. The internal view name `features` refers to the reading view, labelled **Details** when graphs are available.

Explore the Navigator’s own requirements in the feature tree.

Use the breadcrumb to return to a broader feature. **All states** removes the state filter. Browser history and page links preserve the path and selection. Agent and browser share one last reading position per workspace.

Use **Comment** for the selected requirement. The speech bubble in the sketch header targets the entire sketch. Use the Codex browser’s **Annotate** tool to discuss a specific element. In another browser, share the page link. Comments leave the selection unchanged.

## Agent workflow

The viewer reads product files from `requirements/`. Use the local CLI from this folder. Read the current context on each request that refers to the current selection. The viewer follows agent focus and validated content changes automatically.

```sh
node src/cli.js list
node src/cli.js context
node src/cli.js focus navigator feature:views state:feature view:states
node src/cli.js focus navigator feature:reading requirement:selection
node src/cli.js focus navigator section:principles
node src/cli.js focus navigator section:useCases
node src/cli.js show navigator
node src/cli.js validate navigator
```

Focus also accepts `path:behavior/views`, `action:inspect`, `case:change`, `principle:refinement` or `useCase:learn`. For a new product, use `node src/cli.js create <id> "Title" "Purpose"`.

For approved changes, copy the original YAML to a unique file in `.local/`. Preserve IDs, comments and other edits. Use the revision from `show` with `node src/cli.js apply <id> <revision> .local/<draft>.yaml`. On conflict, merge with the current source before retrying. Validate and focus the affected item. Local backups and focus are outside the requirements.

## Content

Use the [Navigator’s requirements](requirements/navigator.yaml) as an example. Give a capability its own feature when it needs an explanation of its own. Use `parents` to place it under a broader goal. Keep actions and observable requirements with the feature they describe.

Start with a title, purpose and optional feature descriptions. See [the example](requirements/navigator.yaml) for state and action IDs, cases and meaningful loops. An action can list `via` methods and an optional `parent` action. A case refers to an action or names an external `event`. The same case supplies the decision and state views. A missing transition makes no claim about state. Use `related` for links to shared features and `designs` for named design URLs.

Optional [presentation files](presentation/navigator/sketches.yaml) bind the product overview (`/`), feature IDs or `feature/state` pairs to named sketches. Repeat a name to share one sketch. The current viewer only renders feature and state bindings. Use cases and principles are text chapters. The viewer renders a limited vocabulary of passive HTML and CSS elements. A named part can refer to a feature or `feature/requirement` for annotation. Presentation files contain no executable markup.

## Verify

```sh
npm test
npm run check
```

Read [the architecture](ARCHITECTURE.md) for the separation between product content, presentation and reading position.
