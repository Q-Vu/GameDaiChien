# 🤝 Báo Cáo Hợp Tác Dự Án — NEXUS PULSE

## Vai Trò Nhóm
- **Nhóm trưởng (Team Lead — Antigravity / Gemini):** Lên ý tưởng tổng thể, thiết kế kiến trúc server/client publish-ready, lập trình `shared-engine.js`, `server.js`, `renderer.js`, `audio.js`, `app.js`, giao diện HUD/Lobby, viết test và cấu hình deploy online.
- **Thành viên (Subagent thiết kế & cân bằng — đóng vai ChatGPT/Designer):** Phản biện cân bằng thông số 3 lớp nhân vật, vòng lặp Downed/Revive, cơ chế Pact/Betrayal, và đề xuất 5 lỗi biên (edge cases) quan trọng cho engine dùng chung.

> **Lưu ý minh bạch:** Môi trường máy hiện tại chưa cài CLI/API kết nối trực tiếp tới ChatGPT (`codex`/`openai` không có, `OPENAI_API_KEY` chưa cấu hình), nên Nhóm trưởng đã phân công một subagent AI nội bộ đảm nhận vai trò thành viên thiết kế & cân bằng để cùng hoàn thiện sản phẩm. Tài liệu này giúp bạn có thể gửi tiếp cho ChatGPT bất cứ lúc nào để mở rộng game!

## Các Quyết Định Thiết Kế Đã Áp Dụng Từ Thảo Luận Nhóm
1. **Single Source of Truth (`public/js/shared-engine.js`):**
   - Dùng chung 1 file mô phỏng deterministic (Mulberry32 PRNG, `dt = 1/60` cố định, sắp xếp player theo ID) cho cả **Node.js server** và **chế độ Bot offline trên trình duyệt**.
2. **Thứ tự pha xử lý cố định (Fix lỗi Zombie Revive):**
   - Di chuyển → Pulse Nova → Sát thương / Kết liễu → Tia hỗ trợ / Hồi sinh → Chuyển trạng thái Gục Ngã / Chết.
3. **Bảo vệ Liên Minh khỏi bắn nhầm (`pactEpochAtFire` + double-hit guard):**
   - Đạn bắn ra trước khi lập Pact không gây phản bội.
   - Bắn 1 phát trúng đồng minh chỉ cảnh báo; bắn có chủ đích phát thứ 2 (cách 0.12–0.85s) mới kích hoạt **Phản Bội** + **Bị Truy Nã (4s)**.
4. **Dọn dẹp tham chiếu nguyên tử (`removeEntity`):**
   - Khi người chơi thoát/mất mạng, tự động xóa `beamTargetId`, `reviveBy`, `pendingTruceFrom`, `pactPartnerId` ở tất cả thực thể liên quan.
5. **Chống xuyên tường khi Lướt / Đẩy lùi:**
   - Sub-step circle-vs-AABB khi quãng đường mỗi tick vượt quá nửa bán kính nhân vật (`PLAYER_RADIUS = 20`).
6. **Cân bằng độ dài trận đấu sau Smoke Test:**
   - Sau bài test 8 bot trong 30s (`cyan: 233, coral: 249, kills: 8, revives: 2, heal: 711`), nâng mốc thắng lên `600` (Đội Đấu) và `260` (Loạn Đấu Pact) để mỗi trận kéo dài ~2–3 phút gay cấn.

## Ý Tưởng Mở Rộng Tiếp Theo (Gợi ý khi làm việc thêm với ChatGPT)
- Thêm bản đồ thứ 2 (Arena băng / Dung nham) cho chủ phòng chọn.
- Thêm bảng xếp hạng toàn cầu lưu bằng SQLite / Redis / Supabase.
- Thêm chế độ **Co-op Boss Wave** (cả phòng hợp sức đánh trùm Nexus Core khổng lồ).
- Thêm hệ thống skin/màu hào quang mở khóa theo số lần cứu đồng đội & thắng trận.
