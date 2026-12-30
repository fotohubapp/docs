# Go

There is no published FOTOhub Go module. The API is plain HTTPS and JSON, so the standard library
is enough (Go 1.21 or newer).

```bash
export FOTOHUB_API_KEY="fh_live_your_api_key"
```

## A small client

Save as `fotohub.go`.

```go
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

// APIError carries the status and the raw error body.
type APIError struct {
	Status     int
	Body       string
	RetryAfter string
}

func (e *APIError) Error() string { return fmt.Sprintf("fotohub: %d %s", e.Status, e.Body) }

var httpClient = &http.Client{Timeout: 5 * time.Minute}

func call(ctx context.Context, method, path string, body, out any, headers map[string]string) error {
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, "https://apis.fotohub.app"+path, reader)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+os.Getenv("FOTOHUB_API_KEY"))
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	res, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(res.Body)
	if err != nil {
		return err
	}
	if res.StatusCode >= 400 {
		return &APIError{res.StatusCode, string(raw), res.Header.Get("Retry-After")}
	}
	return json.Unmarshal(raw, out)
}
```

## Image, chat and video

Save as `main.go` next to it and run `go run .` (after `go mod init example`).

```go
package main

import (
	"context"
	"fmt"
	"log"
	"time"
)

func main() {
	ctx := context.Background()

	// Image
	var image struct {
		Images []struct {
			URL string `json:"url"`
		} `json:"images"`
		CostUSD float64 `json:"cost_usd"`
	}
	err := call(ctx, "POST", "/v1/ai/generate/image", map[string]any{
		"model":  "seedream-5-0-260128",
		"prompt": "A ceramic mug on a wooden table, soft morning light",
	}, &image, map[string]string{"X-Idempotency-Key": fmt.Sprint(time.Now().UnixNano())})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(image.Images[0].URL, image.CostUSD)

	// Chat
	var chat struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	err = call(ctx, "POST", "/v1/ai/chat/completions", map[string]any{
		"model":    "gpt-5.6-terra",
		"messages": []map[string]string{{"role": "user", "content": "Describe a mug in two lines."}},
	}, &chat, nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(chat.Choices[0].Message.Content)

	// Video: submit, then poll
	var job struct {
		JobID    string `json:"job_id"`
		Status   string `json:"status"`
		VideoURL string `json:"video_url"`
		Error    string `json:"error"`
	}
	err = call(ctx, "POST", "/v1/ai/generate/video", map[string]any{
		"model":    "seedance-2-0-mini",
		"prompt":   "A paper boat drifting on a calm pond",
		"duration": 5,
	}, &job, map[string]string{"X-Idempotency-Key": fmt.Sprint(time.Now().UnixNano())})
	if err != nil {
		log.Fatal(err)
	}
	poll := "/v1/ai/generate/video/" + job.JobID
	waitCtx, cancel := context.WithTimeout(ctx, 30*time.Minute)
	defer cancel()
	for job.Status == "queued" || job.Status == "processing" {
		select {
		case <-waitCtx.Done():
			log.Fatal(waitCtx.Err())
		case <-time.After(10 * time.Second):
		}
		if err := call(waitCtx, "GET", poll, nil, &job, nil); err != nil {
			log.Fatal(err)
		}
	}
	if job.Status != "completed" {
		log.Fatalf("video %s: %s", job.Status, job.Error)
	}
	fmt.Println(job.VideoURL)
}
```

## Verify a webhook

Deliveries carry `X-FotoHub-Signature`, the hex HMAC-SHA256 of the raw request body, keyed with the
secret returned when you [created the webhook](/guides/webhooks).

```go
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"os"
)

func webhook(w http.ResponseWriter, r *http.Request) {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	mac := hmac.New(sha256.New, []byte(os.Getenv("FOTOHUB_WEBHOOK_SECRET")))
	mac.Write(raw)
	want := hex.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(want), []byte(r.Header.Get("X-FotoHub-Signature"))) {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	w.WriteHeader(http.StatusOK)
}
```

See [Errors](/api/errors) for status codes. Retry `429` and `5xx` with the same
`X-Idempotency-Key`.
