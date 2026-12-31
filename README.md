# Hardware | Cyberpunk Roleplaying

Hardware is a cyberpunk roleplaying game of survival in a dark future of criminals, corporations, opportunity, and a city that grinds away your humanity. Character generation is quick, scenarios are tense rewarding careful planning, and combat is fast-paced, tactical and deadly.

Inspired by the cyberpunk genre, including *Neuromancer* and *Cyberpunk 2077*. The rules are built upon [Cairn](https://cairnrpg.com).

- **Virtual Tabletop (Terminal):** [https://terminal.hardwarerpg.com](https://terminal.hardwarerpg.com)
- **License:** Rules text under `rules/` is licensed under [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Website source code under `src/` is licensed under the MIT License (see [LICENSE](LICENSE)).

---

## Local Website Development

Requires **Node.js 22.21.1** (pinned in `.tool-versions` and `.node-version`).

```sh
npm install
git config --local core.hooksPath .githooks

npm run dev      # start local dev server
npm run build    # build static site to dist/
npm run preview  # preview dist/ locally
```
