# CFO Consulta de Aulas

Frontend estatico para consultar aulas realizadas por aluno no Firestore.

## Arquivos

- `index.html`: estrutura da pagina.
- `styles.css`: identidade visual e responsividade.
- `app.js`: inicializacao Firebase e consulta Firestore.
- `build.mjs`: gera os assets minificados e o HTML para uso no forum.
- `wrangler.jsonc`: configuracao do projeto existente `cfo-system` no Cloudflare Pages.

## Build e deploy dos assets

Execute os comandos dentro de `frontend/`, que e a raiz deste repositorio Git.
Requer Node.js 22 ou superior e Yarn 1.22.22.

```sh
yarn install --frozen-lockfile
yarn build
```

O build gera `dist/app.min.js`, `dist/styles.min.css` e `dist/index.html`.
Tambem inclui os arquivos nao minificados para manter os caminhos existentes.
Somente `dist/` e publicado; os scripts de importacao e as credenciais do diretorio pai nao entram no deploy.

O HTML gerado aponta para:

- `https://cfo-system.goufix.dev/app.min.js`
- `https://cfo-system.goufix.dev/styles.min.css`

O dominio `cfo-system.pages.dev` continua servindo os mesmos arquivos.
Para usar outro endereco no HTML, defina `ASSET_BASE_URL` ao executar o build.

### Publicacao local

```sh
yarn wrangler login
yarn deploy --branch main
```

`yarn deploy` sempre executa o build antes do upload. A branch `main` e a branch
de producao do projeto Pages existente. Para um preview, use outra branch:

```sh
yarn deploy --branch preview
```

Para servir o build localmente com Pages:

```sh
ASSET_BASE_URL=http://localhost:8788 yarn dev
```

Os headers permitem carregar os assets pelo forum (CORS) e exigem revalidacao
do cache, pois os nomes dos arquivos sao fixos entre deploys.

### GitHub Actions

O workflow `.github/workflows/deploy-cloudflare-pages.yml` usa o mesmo build e
a versao de Wrangler fixada no `yarn.lock`. Publica em pushes para `main` e
tambem pode ser executado manualmente.

Configure estes secrets no repositorio do GitHub:

- `CLOUDFLARE_API_TOKEN`: token com permissao **Account / Cloudflare Pages / Edit** na conta do projeto.
- `CLOUDFLARE_ACCOUNT_ID`: `13801ff66bed8a33cd85a18a27e79647`.

O nome do projeto vem de `wrangler.jsonc`; nao e necessario um secret para ele.
O arquivo de configuracao preserva a compatibility date obtida do projeto existente.

## Configuracao obrigatoria

Substituir em `app.js` o objeto `firebaseConfig` pelo config Web App do Firebase.

Este config vem do Firebase Console em:

`Project settings > General > Your apps > Web app > SDK setup and configuration`

Nao use service account no frontend.

## Placeholders obrigatorios de imagem

Substituir no `index.html` e `app.js`:

- `https://PLACEHOLDER_CDN_URL/cfo-brasao.png`
- `https://PLACEHOLDER_CDN_URL/current-user-avatar.png`
- `https://PLACEHOLDER_CDN_URL/student-avatar-placeholder.png`
- `https://PLACEHOLDER_CDN_URL/student-avatar-{studentKey}.png`
- `https://PLACEHOLDER_BACKUP_URL`

## Firestore

Collections esperadas:

`classAttendances`

`evaluations`

Campos usados pela pagina em `classAttendances`:

- `class`: string
- `classDate`: timestamp
- `studentKey`: string
- `professor`: string

Campos usados pela pagina em `evaluations`:

- `evaluationDate`: timestamp
- `evaluatedKey`: string
- `evaluator`: string
- `result`: string
- `resultKey`: string

Queries usadas:

```js
where('studentKey', '==', studentKey)
orderBy('classDate', 'desc')
limit(200)

where('evaluatedKey', '==', studentKey)
orderBy('evaluationDate', 'desc')
limit(200)
```

Se o Firestore solicitar indice composto, crie pelo link exibido no erro do console.

## Rules

Para uma pagina publica de consulta, publique regras permitindo apenas leitura das collections `classAttendances` e `evaluations`.

Exemplo em `firestore.rules`:

```txt
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /classAttendances/{attendanceId} {
      allow read: if true;
      allow create, update, delete: if false;
    }

    match /evaluations/{evaluationId} {
      allow read: if true;
      allow create, update, delete: if false;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Essas regras deixam a busca publica, mas impedem alteracao dos dados pelo frontend.

## Uso em custom page

O `index.html` de desenvolvimento usa:

```html
<script type="module" src="./app.js"></script>
```

Para publicar a pagina no forum, use o conteudo de `dist/index.html`, gerado por
`yarn build`, com as referencias absolutas para os assets minificados.
Mantenha `type="module"`: o JavaScript importa o SDK Firebase como modulo.
