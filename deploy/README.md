# Deploy

The site is static: GitHub Actions builds it and the server only serves files. There is no Docker and no Node on the server's side of the flow.

```
push to staging → .github/workflows/deploy.yml
  build:  pnpm install --frozen-lockfile → pnpm astro check → pnpm build → site.tgz (artifact)
  deploy: (environment "staging") ssh deploy@<server> <sha> < site.tgz
            → ilboga-deploy staging: unpack into releases/<UTC>-<sha7>, swap the `current` symlink
            → Caddy serves /srv/ilboga/staging/current at staging.ilboga.dev

by hand → .github/workflows/promote.yml (input: a Deploy run on staging, default the latest successful one)
  promote: (environment "production") download that run's site.tgz, ssh deploy@<server> <sha> < site.tgz
            → ilboga-deploy production → /srv/ilboga/production/current
            → Caddy serves it at ilboga.dev (www.ilboga.dev redirects there)
```

Production gets the very files checked on staging, not a new build. Artifacts are kept 7 days, so a staging build older than that has to be deployed to staging again before it can be promoted.

## Files

| In the repo | On the server |
|---|---|
| `deploy/ilboga-deploy` | `/usr/local/bin/ilboga-deploy` (root, 755) |
| `deploy/Caddyfile` | `/etc/caddy/Caddyfile` |
| `deploy/sites/*.caddy` | `/etc/caddy/sites/*.caddy` |

The server copies are installed by hand: after changing one of these files, copy it over and reload (`caddy validate --config /etc/caddy/Caddyfile` then `systemctl reload caddy`).

## Server layout

- Caddy from the official apt repository (Cloudsmith `caddy/stable`), as a systemd service. It gets and renews the certificates by itself, once the DNS name points at the server.
- User `deploy`: no password, no sudo, only listed in `AllowUsers` next to the admin user. Each key in its `~/.ssh/authorized_keys` is bound to one target:
  `restrict,command="/usr/local/bin/ilboga-deploy staging" ssh-ed25519 … ilboga-deploy-staging`
  `restrict,command="/usr/local/bin/ilboga-deploy production" ssh-ed25519 … ilboga-deploy-production`
  A key can only publish to its own target; any other command is rejected by the script.
- `/srv/ilboga/<target>/` is owned by `deploy`: `releases/` (the last 5), `current` (symlink to the live one), `deploy.lock`.
- Firewall: 22/tcp, 80/tcp, 443/tcp, 443/udp (HTTP/3).

## GitHub

One environment per target: `staging` (deployed by pushes to the `staging` branch) and `production` (deployed by Promote, run from `main`). Each has:

- secret `DEPLOY_SSH_KEY`: the private half of that target's key;
- variable `DEPLOY_HOST`: the server address;
- variable `DEPLOY_KNOWN_HOSTS`: the server's host key line (`<address> ssh-ed25519 AAAA…`).

## Rollback

Point `current` back at an earlier release (as the admin user), in `/srv/ilboga/staging` or `/srv/ilboga/production`:

```
cd /srv/ilboga/production
ls releases/
sudo -u deploy ln -sfn "$PWD/releases/<release>" current.new && sudo -u deploy mv -T current.new current
```

The next push to `staging`, or the next Promote, publishes a new release on top. Promoting an earlier staging run (its id in the `run` input) is the other way back, within the artifacts' 7 days.

## Production

ilboga.dev (canonical, `site` in `astro.config.mjs`) and www.ilboga.dev (permanent redirect to it), served from `/srv/ilboga/production/current` by `sites/production.caddy`: the same rules as staging, without `X-Robots-Tag`, with `Strict-Transport-Security`. The DNS is at OVH: A and AAAA records of both names point at the server; the MX and SPF records are OVH mail and stay as they are.

Moving a domain onto the server: deploy a first release with the production key while the DNS still points elsewhere, switch the records, wait until OVH's nameservers serve them (`dig @ns101.ovh.net ilboga.dev`), and only then add the site to Caddy and reload: the certificate can only be obtained once the name points here, and failed attempts before that make Caddy wait longer between retries.
