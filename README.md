# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/de868d50-076c-49a8-b568-b1192a2d0eec

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/de868d50-076c-49a8-b568-b1192a2d0eec) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Two sites from one codebase

This repo builds two versions of the site:

- `npm run dev` runs the UK site (`VITE_REGION=uk`). `VITE_REGION=global npm run dev` runs lflauto.com.
- `npm run build:uk` and `npm run build:global` write to `dist/uk` and `dist/global`.
- `npm run test:edge` tests the CloudFront geo-redirect function.
- `docker build --build-arg VITE_REGION=global -t lflauto . && docker run -p 8080:80 lflauto` runs it in Docker.

Per-site text, contact details and SEO live in `src/config/regions.ts`.

## How is it deployed?

Pushes to `main` build both sites with Docker in GitHub Actions and upload them to S3 behind CloudFront.
See [infra/README.md](infra/README.md) for the architecture, costs, the geo redirect rules and first-time AWS setup.
