# Active patches

Applied by `override-sources.sh` to the source repo before export
(`patches/*.patch`, sorted, `-p1` because they carry `--- a/` headers).

## 0001-workspaces-exclude-dist-dynamic.patch

Adds `!plugins/**/dist-dynamic/**` to the root `workspaces` glob.

**Do not drop this as "unnecessary upstream divergence."** Without it this
workspace can export exactly one plugin per run. `rhdh-cli plugin export
--embed-package` writes the embedded copy *inside the source tree*, at
`plugins/<p>/backend/dist-dynamic/embedded/<pkg>`, and upstream's bare
`plugins/**` glob matches it. The embedded copy then collides with the real
package and yarn aborts at project setup for every later export:

```
must not have multiple workspaces with the same name
package '@aws/amazon-ecs-plugin-for-backstage-common' has conflicts in the following paths:
    source-repo/plugins/ecs/backend/dist-dynamic/embedded/aws-amazon-ecs-plugin-for-backstage-common
    source-repo/plugins/ecs/common
```

Observed on PR #228 (ADR-011 repoint to awslabs): `plugins/ecs/frontend`
published, then `plugins/ecs/backend`'s embed step poisoned the checkout and the
remaining five exports failed. The retired `veecode-platform` fork carried this
same negation in its root `package.json`, which is why the fork never hit it.

On a clean checkout the negation is a no-op: `yarn workspaces list` returns the
same 31 workspaces with and without it (verified against `awslabs@b492f565` with
`yarn-4.12.0`). It only excludes build artifacts, which were never in
`yarn.lock`.

Applies to `awslabs/backstage-plugins-for-aws` @ `b492f565`. Any `repo-ref` bump
should re-check that the hunk still applies — a failing patch fails the export.

Prior art: `workspaces/aws-ecs/patches/1-avoid-double-wildcards.patch` (that
workspace is currently disabled) fixes the same collision on the same upstream
repo at an older ref by narrowing the glob to `plugins/*/*` instead of adding a
negation. Verified equivalent against `b492f565` — both forms yield the same 31
workspaces, and upstream has no package under `plugins/` above or below depth 2.
Either form is fine; don't add both.

## 0002-m4-nfs-alpha-ecs-codebuild-codepipeline.patch

Os frontends ECS, CodeBuild e
CodePipeline não têm entrada do front-end novo (NFS) na fonte da AWS. O patch
acrescenta ao `package.json` de cada um o export `./alpha` (raiz intacta) e as
dependências `@backstage/frontend-plugin-api` e `@backstage/core-compat-api`, e
atualiza as entradas desses três workspaces no `yarn.lock`. O código da entrada
fica em `plugins/<p>/frontend/overlay/src/alpha.tsx` (copiado na exportação).

## 0003-proxy-addr-2.0.8.patch

`proxy-addr` 2.0.7 to 2.0.8 in `yarn.lock` (CVE-2026-90711, critical). These are the
three lines of the upstream commit `61e54a7`. It is a patch and not a `repo-ref` bump so
that no other upstream update comes with it. The hunk is written against the
`yarn.lock` that 0002 leaves. Remove it when `repo-ref` advances past `61e54a7`.
