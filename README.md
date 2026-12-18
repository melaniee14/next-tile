# NextTile Website

The website for NextTile

## Run it on your computer

You need [Node.js](https://nodejs.org) (version 20 or newer) installed once.

1. Open a terminal in this folder.
2. Install the building blocks (first time, or after someone adds a new one):
   `npm install`
3. Start the site:
   `npm run dev`
4. Open the link it prints (usually http://localhost:5173). The page updates
   automatically when you save a file. Press `Ctrl + C` in the terminal to stop.

## Check it before sharing

    npm run build

To look at that finished version: `npm run preview`

## Put it online (deploy)

The site is hosted on [Vercel](https://vercel.com), which is connected to the GitHub
repository, so you don't need to deploy by hand:

- **Every time `main` is updated on GitHub** (for example, when a Pull Request is
  merged), Vercel automatically rebuilds the site and the live website updates
  within a minute or two.
- **Every branch and Pull Request** gets its own preview link from Vercel, so you can
  check changes online before they go live. The link appears on the Pull Request
  on GitHub.
- If something is broken, the build fails and the live site stays on the last working
  version. You can see what went wrong in the Vercel dashboard under **Deployments**.

## Making changes with Git

1. Make a branch for your change: `git checkout -b feature/my-change`
2. Save your work: `git add .` then `git commit -m "what you changed"`
3. Send it to GitHub: `git push`
4. Open a Pull Request on GitHub so the team can review it, then merge it into `main`.

Tip: file names should match exactly, including capital letters (e.g. `About.tsx`,
not `about.tsx`). Macs ignore the difference but the live server doesn't.
