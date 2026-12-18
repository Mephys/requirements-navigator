# Requirements Navigator

Explore a software specification one feature at a time. Follow an action through its possible outcomes, inspect state transitions and share the exact requirement you are reading with an AI agent.

Consider a customer who asks to cancel an order. Has the warehouse started packing it? Has the carrier already collected it? Should the shop issue a refund? The included [fictional shop](examples/online-shop/requirements/shop.yaml) describes five outcomes for the same action. The Navigator builds its decision tree and state graph from those cases.

## Run locally

Use Node.js 20 or newer. From the repository root, run

```sh
npm ci --ignore-scripts
npm start
```

Open [the viewer](http://127.0.0.1:43131/) in a browser or in the right pane of Codex. On Windows, [Start.cmd](Start.cmd) installs the dependency if needed and opens the viewer.

The local service listens on the loopback interface. `npm start` starts it in the background or reuses the running instance. For a foreground session, run `node src/server.js` instead when the port is free. Press Ctrl+C to stop the foreground service.

## Try a cancellation

1. Choose **Fictional example · Online shop** from the project menu.
2. Open **Cancel an order**. In **Actions**, select **Request cancellation**.
3. In **Decisions**, compare the five outcomes. Choose the case where the carrier has collected the parcel.
4. In **States**, follow the loop at **Shipped**. The order stays shipped and the customer can request a return.

Switch back to **Requirements Navigator** to browse the [specification of the Navigator itself](requirements/navigator.yaml). Expand a branch with its arrow or select its name to read the description. On narrow screens, open **Feature tree** above the text.

## Work with an agent

Use the viewer to select a passage. In Codex, use **Comment** or annotate part of a sketch to discuss it in chat. You can also share a page link. The local CLI lets an agent read the current selection and focus the viewer on a different passage.

```sh
node src/cli.js list
node src/cli.js focus shop feature:cancellation case:shipped view:decisions
node src/cli.js context
node src/cli.js focus navigator feature:sketches
node src/cli.js show navigator
```

The browser and CLI share one reading position per workspace. Read `context` again whenever a request depends on the selected passage.

For an agreed change, use the revision from `show`. Copy the relevant requirements file to a unique draft under `.local/`, edit the draft and apply it with `node src/cli.js apply <id> <revision> .local/<draft>.yaml`. A stale revision is rejected. Compare the latest source with the draft before retrying. Run `node src/cli.js validate <id>` and focus the changed passage for review.

## Project files

| Project | Requirements | Optional sketches |
| --- | --- | --- |
| Requirements Navigator | [Specification](requirements/navigator.yaml) | [Presentation](presentation/navigator/sketches.yaml) |
| Fictional online shop | [Specification](examples/online-shop/requirements/shop.yaml) | [Presentation](examples/online-shop/presentation/shop/sketches.yaml) |

Each specification uses stable identifiers for features, actions, states and cases. A case records an action or event, a condition when needed and an observable result. A recorded transition can return to the same state. With no transition, the case makes no claim about the state.

The current viewer discovers files in the local `requirements/` folder and in `examples/*/requirements/`. Opening arbitrary external repositories in place is planned. The `create` command currently writes to this checkout. Keep private specifications out of the public repository.

## Implementation and design

The [architecture notes](ARCHITECTURE.md) describe how the viewer and CLI work together. The [layout sketches](presentation/navigator/review/index.html) show the proposed overview, feature and behavior pages. Open the HTML file locally to compare them. The current viewer shows one behavior graph at a time.

## Verify

```sh
npm test
npm run check
```

## License

[MIT](LICENSE)
