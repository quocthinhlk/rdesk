# Test tích hợp

Gắn build tag `integration`, chạy với PostgreSQL thật qua testcontainers (`internal/platform/db/dbtest`):

    task server:test:integration

Cần Docker. Trên máy dev không có Docker, test tự skip; trong CI (`CI` có giá trị), thiếu Docker là lỗi.
