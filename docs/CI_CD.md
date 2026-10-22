# CI/CD Pipeline

Workflow: `.github/workflows/ci-cd.yml`

| Trigger | What runs |
|---|---|
| Pull request to `main` | Backend checks + tests, frontend build |
| Push to `main` | Same, then **automatic deploy** to https://finance.novulabs.net |
| Manual (`Run workflow`) | Same as a push to `main` |

## Stages

1. **Backend**: `manage.py check`, `makemigrations --check` (fails if a model change has no migration), full test suite.
2. **Frontend**: `npm ci` and `npm run build`; the built app is passed to the deploy job so production always ships a fresh build.
3. **Deploy** (only on `main`, only if 1 and 2 pass): uploads the release over SSH and runs `deploy/remote_deploy.sh` on the server, which:
   - backs up the SQLite database and current code to `/opt/finance-backups` (last 10 kept),
   - installs dependencies, runs `collectstatic` and `migrate`,
   - restarts the service and waits for `/api/health/`,
   - **rolls back code and database automatically** if anything fails.
4. **Verify**: the pipeline checks the public HTTPS health endpoint.

## One-time setup (GitHub → Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `VPS_HOST` | `187.52.122.85` |
| `VPS_USER` | `root` (or a dedicated deploy user) |
| `VPS_SSH_KEY` | private key whose public half is in the server's `~/.ssh/authorized_keys` |
| `VPS_KNOWN_HOSTS` | *(optional but recommended)* output of `ssh-keyscan 187.52.122.85` |

Create the `production` environment (Settings → Environments) and optionally add required reviewers to
approve each deploy. Protect `main` (Settings → Branches) and require the **Backend** and **Frontend**
checks before merging.

Generate a dedicated deploy key with: `ssh-keygen -t ed25519 -f deploy_key -N ""`, then add `deploy_key.pub`
to the server and paste `deploy_key` into the `VPS_SSH_KEY` secret.

## Manual rollback

```bash
ls /opt/finance-backups                       # pick a timestamp
tar xzf /opt/finance-backups/code-<STAMP>.tgz -C /opt/finance
cp /opt/finance-backups/db-<STAMP>.sqlite3 /opt/finance/backend/db.sqlite3
chown -R finance:finance /opt/finance && systemctl restart finance
```
