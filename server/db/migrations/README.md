# Migration

File `NNNN_<mô tả>.sql` theo định dạng goose (`-- +goose Up` / `-- +goose Down`), được nhúng vào binary.

- Chạy: `server migrate up|down|status` (down lùi một bước).
- Không sửa migration đã phát hành; thêm file mới.
- Bảng nghiệp vụ có `org_id`; khóa ngoại kép `(org_id, …)` chặn tham chiếu chéo tổ chức.
