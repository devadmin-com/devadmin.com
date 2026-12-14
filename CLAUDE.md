# devadmin.com

Static site for GitHub Pages: hand-written HTML in the repo root, with no framework and no build. See README.md for the layout.

- Header/footer markup is duplicated across `index.html`, `work-with-us/`, `values/` and `404.html`. Keep them in sync, and set `aria-current="page"` on the current page's nav link.
- Bump `?v=N` on `site.css` / `site.js` references in all pages whenever those files change (cache busting).
- Page copy was migrated verbatim from the old WordPress site. Don't "fix" its wording unless asked.
- Images: only WebP from `assets/img/gallery/` (`name.webp` full, `name-sm.webp` thumb). Use root-absolute paths (`/assets/...`).
- Preview with `./serve.sh` (python http.server on :8080).
- Before every push, run `python3 scripts/check-links.py` and fix anything it reports. CI runs it on every push too.
- Pushing: do it yourself, don't hand it to the user. The default `gh` account (`vvorski`) and the SSH key only have read access to `devadmin-com/devadmin.com`; `devavictor` can write. Push with:
  `gh auth switch --hostname github.com --user devavictor && git -c credential.helper= -c credential.helper='!gh auth git-credential' push https://github.com/devadmin-com/devadmin.com.git main; gh auth switch --hostname github.com --user vvorski`
  Pushing `main` publishes the live site (GitHub Pages builds in a minute or two).
