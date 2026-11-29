# Deploy

The site is static: GitHub Actions builds it and the server only serves files. There is no Docker and no Node on the server's side of the flow.

```
push to staging → .github/workflows/deploy.yml
  build:  pnpm install --frozen-lockfile → pnpm astro check → pnpm build → site.tgz (artifact)
  deploy: (environment "staging") ssh deploy@<server> <sha> < site.tgz
            → ilboga-deploy staging: unpack into releases/<UTC>-<sha7>, swap the `current` symlink
            → Caddy serves /srv/ilboga/staging/current at staging.ilboga.dev
```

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
  A key can only publish to its own target; any other command is rejected by the script.
- `/srv/ilboga/<target>/` is owned by `deploy`: `releases/` (the last 5), `current` (symlink to the live one), `deploy.lock`.
- Firewall: 22/tcp, 80/tcp, 443/tcp, 443/udp (HTTP/3).

## GitHub

One environment per target, with deployment branches limited to the branch that publishes it (`staging` for staging):

- secret `DEPLOY_SSH_KEY`: the private half of that target's key;
- variable `DEPLOY_HOST`: the server address;
- variable `DEPLOY_KNOWN_HOSTS`: the server's host key line (`<address> ssh-ed25519 AAAA…`).

## Rollback

Point `current` back at an earlier release (as the admin user):

```
cd /srv/ilboga/staging
ls releases/
sudo -u deploy ln -sfn "$PWD/releases/<release>" current.new && sudo -u deploy mv -T current.new current
```

The next push to `staging` publishes a new release on top.

## Production (not set up yet)

- A `production` environment with its own key, bound to `ilboga-deploy production`, promoted by hand (`workflow_dispatch`) with the artifact already checked on staging.
- `sites/production.caddy` for `ilboga.dev` and `www`, without `X-Robots-Tag`.
- Decide the canonical host (apex or `www`), set `site:` in `astro.config.mjs`, settle trailing slashes.
- DNS: lower the TTL the day before, switch the records, then remove the domain from the old host.
