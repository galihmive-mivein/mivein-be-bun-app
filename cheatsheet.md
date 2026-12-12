## Some personal command, cause editing in Windows and execute in WSL.
sed -i 's/\r$//' secret.env
sed -i 's/\r$//' variable.env
set -a && source .env && set +a

## Secret and Variable command for push to github.
gh secret set -f secret.env --env production
gh variable set -f variable.env --env production
