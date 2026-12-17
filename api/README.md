# api

Contract REST: [openapi.yaml](openapi.yaml) (OpenAPI 3.1). Giải thích luồng ở [docs/PROTOCOL.md](../docs/PROTOCOL.md).

```sh
task api:lint   # redocly lint
task gen        # sinh server/gen/api (oapi-codegen) và web/packages/api-client/src/schema.d.ts (openapi-typescript)
```

- [oapi-codegen.yaml](oapi-codegen.yaml): cấu hình sinh code Go. Endpoint có tag `websocket` không được sinh vì handler viết tay.
- [redocly.yaml](redocly.yaml) và [.redocly.lint-ignore.yaml](.redocly.lint-ignore.yaml): quy tắc lint và các ngoại lệ có lý do.
