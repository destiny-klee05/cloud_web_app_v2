# Koicha on AWS: Terraform with Dev and Prod Environments

This folder builds the Koicha site's hosting on **AWS Amplify Hosting** from code.
The same code builds it twice: once as **dev** and once as **prod**.

| Environment | Amplify app   | Builds from branch | Workspace | Settings file                |
|-------------|---------------|--------------------|-----------|------------------------------|
| dev         | `koicha-dev`  | `dev`              | `dev`     | `environments/dev.tfvars`    |
| prod        | `koicha-prod` | `main`             | `prod`    | `environments/prod.tfvars`   |

Amplify connects to the GitHub repo, runs the Python build (`scripts/build.py`) and
serves the `dist/` folder. Every push to a branch redeploys that environment.
**Promoting** dev to prod means merging the `dev` branch into `main`.

Workspaces keep dev and prod state separate, and a safety check stops the plan if the
workspace and the `.tfvars` file don't match.

---

## 1. What you need

- **Terraform** 1.6 or newer (or OpenTofu: type `tofu` wherever this says `terraform`).
- **AWS CLI**, signed in: run `aws configure` and enter your access key, secret key and region.
- **A GitHub personal access token (classic)** with the `repo` and `admin:repo_hook` scopes
  (GitHub → Settings → Developer settings → Personal access tokens).
- **VS Code** with the **HashiCorp Terraform** extension. `.vscode/settings.json` turns on format-on-save.

## 2. Prepare the repo (once)

Run these from the repo root:

```bash
git pull
git rm amplify.yml                 # the Terraform build_spec replaces it
git commit -m "Remove amplify.yml; build settings now live in Terraform"
git push
git checkout -b dev                # create the dev branch
git push -u origin dev
git checkout main
```

## 3. Check the code locally (no AWS sign-in needed)

```bash
cd infra
terraform fmt
terraform init        # look for "Terraform has been successfully initialized!"
terraform validate    # look for "Success! The configuration is valid."
```

Commit the `.terraform.lock.hcl` file this creates.

## 4. Give Terraform your GitHub token

The token is never written in a file. Set it in the terminal each session:

```bash
# Mac / Linux
export TF_VAR_github_access_token="ghp_your_token_here"
# Windows PowerShell
$env:TF_VAR_github_access_token="ghp_your_token_here"
```

## 5. Deploy dev

```bash
terraform workspace new dev        # first time only; later: terraform workspace select dev
terraform plan  -var-file=environments/dev.tfvars
terraform apply -var-file=environments/dev.tfvars
```

Type `yes`. Then start the first build with the command Terraform prints as
`first_build_command` (later pushes to `dev` build automatically). When it finishes,
open the `site_url` output and check all four tabs.

## 6. Promote to prod

When dev looks right, merge it into `main`:

```bash
git checkout main
git merge dev
git push
```

Then build the prod environment:

```bash
terraform workspace new prod       # first time only; later: terraform workspace select prod
terraform plan  -var-file=environments/prod.tfvars
terraform apply -var-file=environments/prod.tfvars
```

Run its `first_build_command`, then open its `site_url`.

## 7. Tear down

Run once per workspace:

```bash
terraform workspace select dev
terraform destroy -var-file=environments/dev.tfvars
terraform workspace select prod
terraform destroy -var-file=environments/prod.tfvars
```

---

## Notes

- Before committing, run `git status`. No `.tfstate`, `.tfplan` or `.terraform/` files should appear.
  The two `.tfvars` files should; they hold no secrets.
- The `cloud-web-app-v2` app you made by hand in the new Amplify console is separate from these.
  You can keep it or delete it in the console.
- Changing a setting in a `.tfvars` file and applying again updates only that setting. Always read the plan.
