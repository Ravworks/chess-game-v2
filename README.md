# Project template, version 2

A starting point for projects built by AI agents and directed by a human. It is made to
keep the costs per task low, also when the project grows.

## Start a new project
1. On GitHub, choose **Use this template**, then **Create a new repository**.
2. Give the Claude GitHub App access to the new repository.
3. At claude.ai/code, create a project and add the repository to it.
4. In **Project settings > General**:
   - paste `docs/director.md` into **Project instructions**
   - choose **Sonnet** for **Threads** and for **Coordinator**
5. Tell the director what you want to make. It starts with a few questions.

From then on, the director's instructions live only in the project settings. Change them
there, between two milestones. To improve them for new projects, change this
template. The first pull request removes `docs/director.md` from the project, and replaces
this README with one about your project.

## How it works
For each milestone, one worker plans and builds, and another one reviews. You agree with
the plan, try the result, give feedback, and then merge it. That is your approval. For a
difficult milestone, the director can have a stronger model make the plan first, and you
can ask for that too.

A **milestone** is a step in time: something you can try and approve. A **part** is a
place in the code: a folder with one job, such as `src/rules`. A milestone usually adds a
little to several parts.

You can create an issue for anything that comes up. Label it `urgent` if it cannot wait
for the next milestone.

## Where things are
| | |
| :- | :- |
| `AGENTS.md` | The rules every agent follows |
| `docs/director.md` | How the work is planned and divided |
| `docs/spec.md` | The whole project on one page |
| `docs/milestones/` | The plan for the current milestone |
| `docs/decisions.md` | What has been settled, and why |
| `docs/growing.md` | What to do when the project gets bigger |
| `profiles/` | What differs per type of project. The director keeps one. |
| `scripts/setup` | Installs the project on a clean machine |
| `scripts/brief` | Prints what a worker needs to know for a milestone |
| `scripts/verify` | Checks that everything works |
