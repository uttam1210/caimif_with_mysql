# EC2 deployment

The PM2 process must build and start from the same checkout. Do not put a domain URL,
Markdown link, or `.next` path in `cwd`, `distDir`, or PM2 environment variables.

```bash
cd /var/www/html/caimif.sharda.ac.in
git pull
npm ci
npx prisma generate
rm -rf .next
npm run build
test -f .next/server/preview-props.json
pm2 delete caimif.sharda.ac.in || true
pm2 start ecosystem.config.cjs
pm2 save
```

`npm run build` intentionally uses Webpack because the current Turbopack CSS loader
panics in this project. `prestart` validates the production output before PM2 starts
Next.js, preventing a partially copied or stale `.next` directory from serving traffic.
