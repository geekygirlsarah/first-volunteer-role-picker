# FIRST Volunteer Role Picker

It's a static site that asks the user some questions about their volunteer desires or needs and suggests volunteer 
roles based on their answers.

# Overview
- 11ty static site with a simple wizard to suggest volunteer roles for FIRST events
- Styling via Pico.css (CDN)
- Data stored in JSON for easy editing
- Deploy on Netlify; CI via GitHub Actions builds the site

# Local development
1. Install Node.js
2. Run: npm ci
3. Start dev server: npm run dev
4. Build for production: npm run build (outputs to _site)

# Misc notes
## Edit questions and scales (src/_data/criteria.json)
- programs: list of program keys and labels (e.g., FRC, FTC, FLL)
- scale: rename labels or adjust numeric values
- criteria: add or edit questions; each has a stable key, question text, and references the scale

## Edit roles and ratings (src/_data/roles.json)
- Each role has name, programs, description, and ratings per criterion (0..2 by default)
- Ensure every criterion key in criteria.json has a numeric rating in each role

## Scoring
- For each criterion: perScore = 2 - |role - user| (floored at 0)
- Sum and normalize to percentage (0..100)
- Results grouped by program and sorted by top matches

## Netlify (to-do)
- netlify.toml uses: build = npm run build, publish = _site
- Connect repo to Netlify; every push builds and deploys
- Optional: add NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN secrets to GitHub and enable the commented Action step to deploy via CLI
