FROM golang:1.27.5-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -o /nettest .

FROM scratch
COPY --from=build /nettest /nettest
USER 65534:65534
ENTRYPOINT ["/nettest"]
