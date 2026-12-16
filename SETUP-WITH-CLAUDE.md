# Set up Ghawwas al-Ilm with Claude Code

Paste everything between the lines into Claude Code, started in the folder where you keep your
projects (for example `Documents`). Claude does the setup and tells you when it needs you to sign
in or click something.

---

Set up my project Ghawwas al-Ilm on this computer so I can work on it with you. It is my game; a
collaborator put it on GitHub and Cloudflare and made changes since I sent them the code. Do
these steps in order, tell me what you are doing as you go, and stop and tell me exactly what to
do whenever a step needs me (a sign-in in the browser, accepting an invitation, installing
something).

1. Check that Node.js 22 or newer, Git and the GitHub CLI (`gh`) are installed. If any is
   missing, tell me how to install it on this computer and wait for me.
2. Run `gh auth status`. If I am not signed in, run `gh auth login --web -h github.com -p https`
   and tell me to finish it in the browser.
3. Clone the private repository: `gh repo clone huzi-ctrl/ghawwas-al-ilm`, then work inside the
   `ghawwas-al-ilm` folder. If it says the repository is not found, I have not accepted the
   GitHub invitation yet: tell me to accept it (email from GitHub, or
   https://github.com/notifications), then try again.
4. Run `npm ci`, then `npm run check`. Report the result. Everything should pass.
5. Read `CLAUDE.md`, `AGENTS.md`, then `CHANGELOG.md` and `NEXT-STEPS.md`. Give me a short summary
   of what changed since my original code (commit `bbe4351`) and what is still open.
6. Run `npx wrangler whoami`. If I am not signed in, run `npx wrangler login` and tell me to
   allow it in the browser. If I see no account with the Worker `ghawwas-al-ilm`, I have not
   accepted the Cloudflare invitation yet: tell me to accept it, then sign in again.
7. Check the live site: open https://ghawwas-al-ilm.co.uk/api/health. It should show
   `"ok":true` and `"database":true`.
8. Tell me the setup is done, and list what I can ask you to do next (change questions, fix or
   add features, deploy, review answers).

Rules for this project, now and later: follow `AGENTS.md`. Pull before starting work, work on a
branch and open a pull request, add a line to `CHANGELOG.md` for anything my collaborator should
know, never put secrets (tokens, keys) in files or messages, and ask me before anything that
costs money or deploys to the live site.

---
