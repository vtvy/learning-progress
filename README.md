# Learning Progress

Trang tĩnh hiển thị tiến độ học (mobile · backend · web), deploy bằng GitHub Pages.
Không cần build — chỉ HTML/CSS/JS đọc `data/progress.json`.

## Dữ liệu lấy từ đâu

`scripts/sync.mjs` chỉ **đọc** (không ghi gì vào nguồn) rồi tạo `data/progress.json`:

| Nguồn | Lấy gì |
|---|---|
| `hr-core/docs/learn/PROGRESS.md` | % hành trình, phase, kỹ năng, rubric, nhật ký tiến bộ |
| Obsidian `Learning/Progress/Lesson-Tracker.md` | 37 card C/H, log buổi học, hàng đợi retest |
| Obsidian `Learning/Calendar/sessions.csv` + `Study-Calendar.md` | lịch từng buổi, tier, gate/mốc kiểm tra |
| Obsidian `Learning/Progress/Learning-Resume.md` | bài đang học |
| `git log` của hr-core và `Learning/` | số commit theo ngày (heatmap) |

## Cập nhật

```powershell
.\sync.ps1          # sync rồi xem lại bằng npm run dev
.\sync.ps1 -Push    # sync + commit + push lên GitHub
```

Xem ở máy: `npm run dev` → http://localhost:4321 (mở thẳng `index.html` bằng `file://` sẽ không fetch được JSON).

## Cấu hình

Copy `progress.config.example.json` → `progress.config.json` (đã gitignore) để đổi đường dẫn, tiêu đề, ngày mục tiêu.
Có thể ghi đè đường dẫn bằng biến môi trường `HRCORE_DIR`, `VAULT_DIR`.

**`redact`** — danh sách regex thay thế áp lên mọi đoạn chữ trước khi ghi JSON. Repo public thì ai cũng đọc được
`data/progress.json`, nên thêm vào đây tên dự án công ty, tên người, v.v. trước khi push. Xem lại diff của
`data/progress.json` sau mỗi lần sync.

## Deploy GitHub Pages

1. Tạo repo trên GitHub, push nhánh `main`.
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `(root)`.
3. Trang sẽ ở `https://<user>.github.io/<repo>/`.
