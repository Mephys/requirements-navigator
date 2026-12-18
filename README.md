# Requirements Navigator

Explore a software specification one feature at a time. Follow an action through its possible outcomes, inspect state transitions and share the exact requirement you are reading with an AI agent.

## Getting started with Codex

Open a local project in the Codex desktop app. Ask Codex to set up the Navigator once for your user account.

> Clone https://github.com/Mephys/requirements-navigator next to my project, or reuse my existing clone. Check for Node.js 20 or newer and npm. Run `npm run setup` from the Navigator repository. Verify that `requirements-navigator help` works from my project, then start the Navigator and open it in the right pane.

Setup links the `requirements-navigator` command to the clone and installs a personal Codex skill. Keep the clone in place. If the skill does not appear in a new chat, restart Codex.

### Try an example

> Open the fictional online shop in Requirements Navigator. Show me what happens if I cancel an order after the carrier has collected it.

### Work on your own product

In any local project, ask Codex to use the current repository.

> Add this repository to Requirements Navigator. Open its specification or help me start one if it has none.

The Navigator remembers the folder on your machine. Each `requirements/*.yaml` file in that repository appears as a separate product in the menu. Requirements and sketches stay with the project. To remove a folder from the menu, ask Codex to forget it. Its files stay in place.

### Continue later

> Open Requirements Navigator and pick up where we left off.

## Read in a browser

You can also read the specifications in a regular browser without an AI chat pane. With Node.js 20 or newer and npm installed, run `npm ci --ignore-scripts` once in the clone, then `npm start` and open [the local viewer](http://127.0.0.1:43131/). On Windows, [Start.cmd](Start.cmd) handles these steps.

## License

[MIT](LICENSE)
