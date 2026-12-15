# tell-me-everything-api

> Just Tell to Me. I will keep your secret.

## Build Status

|                                          Action Github                                          |                                                                            Codecov                                                                             |
| :---------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| ![Node CI](https://github.com/bervProject/tell-me-everything-api/workflows/Node&Docker/badge.svg) | [![codecov](https://codecov.io/gh/bervProject/tell-me-everything-api/branch/master/graph/badge.svg)](https://codecov.io/gh/bervProject/tell-me-everything-api) |

## Last Version

`0.0.2`

## About

This project uses [Feathers](http://feathersjs.com).

## Node.js version

The root Yarn workspace (`apps/api` and `apps/web`) requires Node.js 24 or 26
(`"engines": { "node": "^24.0.0 || ^26.0.0" }` in the root `package.json`).
`apps/api` declares this range; `apps/web` declares none and was tested on Node.js 24.
Use Yarn 1.22.22 (pinned in `.yarn/releases`).

```sh
yarn install
yarn build
yarn lint
CI=true yarn test   # CI=true stops the web tests (react-scripts) from starting watch mode
```

## Major Env

```env
LINE_CHANNEL_ACCESS_TOKEN=
LINE_CHANNEL_SECRET=
SEARCH_KEY=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
ENCRYPT_SALT=
```

## LICENSE

MIT

```markdown
MIT License

Copyright (c) 2019 Bervianto Leo Pratama's Personal Projects

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
